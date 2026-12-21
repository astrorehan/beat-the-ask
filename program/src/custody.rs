//! Each edition is backed by a real, indivisible SPL unit. The token stays
//! in the record PDA's custody while its beneficiary trades on the ER.
//! Movement out of custody is a base-layer action signed by that beneficiary.
use crate::{errors::Fault, state::Record};
use anchor_lang::{
    prelude::*,
    solana_program::{program::invoke_signed, program_pack::Pack},
};
use spl_token_interface::{
    instruction::transfer_checked,
    state::{Account as TokenAccount, AccountState, Mint},
};

pub(crate) fn token_account(
    info: &AccountInfo,
    mint: &Pubkey,
    owner: &Pubkey,
    amount: u64,
) -> Result<()> {
    require_keys_eq!(*info.owner, spl_token_interface::ID, Fault::Custody);
    let account = TokenAccount::unpack(&info.try_borrow_data()?)?;
    require_keys_eq!(account.mint, *mint, Fault::Custody);
    require_keys_eq!(account.owner, *owner, Fault::TokenOwner);
    require!(
        account.state == AccountState::Initialized
            && account.amount == amount
            && account.delegate.is_none()
            && account.close_authority.is_none()
            && account.is_native.is_none(),
        Fault::Custody
    );
    Ok(())
}

pub fn check_mint(mint: &AccountInfo) -> Result<()> {
    require_keys_eq!(*mint.owner, spl_token_interface::ID, Fault::Custody);
    let unit = Mint::unpack(&mint.try_borrow_data()?)?;
    require!(
        unit.supply == 1
            && unit.decimals == 0
            && unit.mint_authority.is_none()
            && unit.freeze_authority.is_none(),
        Fault::Custody
    );
    Ok(())
}

pub fn bind(
    record: &mut Account<Record>,
    authority: Pubkey,
    mint: &AccountInfo,
    custody: &AccountInfo,
) -> Result<()> {
    check_mint(mint)?;
    token_account(custody, mint.key, &record.key(), 1)?;
    record.mint = mint.key();
    record.authority = authority;
    record.custody = custody.key();
    Ok(())
}

pub fn move_unit<'info>(
    record: &mut Account<'info, Record>,
    owner: &Signer<'info>,
    mint: &AccountInfo<'info>,
    custody: &AccountInfo<'info>,
    wallet: &AccountInfo<'info>,
    token_program: &AccountInfo<'info>,
    bump: u8,
    withdraw: bool,
    revision: u32,
) -> Result<()> {
    require!(
        record.serial > 0 && record.external != withdraw,
        Fault::Location
    );
    require_eq!(record.revision, revision, Fault::Revision);
    require!(record.ask == 0, Fault::Listed);
    require!(
        !record
            .run
            .live((Clock::get()?.unix_timestamp as u64) * 1000),
        Fault::Reserved
    );
    require_keys_eq!(record.mint, mint.key(), Fault::Custody);
    require_keys_eq!(record.custody, custody.key(), Fault::Custody);
    check_mint(mint)?;
    if withdraw {
        record.owner_is(owner.key())?;
    }
    token_account(custody, &record.mint, &record.key(), withdraw as u64)?;
    token_account(wallet, &record.mint, &owner.key(), (!withdraw) as u64)?;
    let (src, dst, auth) = if withdraw {
        (custody, wallet, record.to_account_info())
    } else {
        (wallet, custody, owner.to_account_info())
    };
    let ix = transfer_checked(
        token_program.key,
        src.key,
        mint.key,
        dst.key,
        auth.key,
        &[],
        1,
        0,
    )?;
    let bump_bytes = [bump];
    let seeds: &[&[u8]] = &[b"record", mint.key.as_ref(), &bump_bytes];
    let pdas = &[seeds];
    invoke_signed(
        &ix,
        &[
            src.clone(),
            mint.clone(),
            dst.clone(),
            auth,
            token_program.clone(),
        ],
        if withdraw { pdas } else { &[] },
    )?;
    record.external = withdraw;
    record.owner = owner.key();
    record.run = Default::default();
    record.bump_version()
}
