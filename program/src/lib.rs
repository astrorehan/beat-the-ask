//! Beat the Ask. An escrowed one-of-one record is both the product and the game.
use anchor_lang::prelude::*;
use ephemeral_rollups_sdk::{
    anchor::{commit, delegate, ephemeral},
    cpi::DelegateConfig,
    ephem::{FoldableIntentBuilder, MagicIntentBundleBuilder},
};

declare_id!("5Smyi5zdYYnWKL6aP8NH49vu4jgrKkHSjCVP1gdQMrfP");

mod archives;
mod contexts;
mod custody;
pub mod errors;
mod oracle;
pub mod rhythm;
pub mod state;

pub use contexts::*;
use errors::Fault;
use rhythm::{authenticate_tap, validate_time};
use state::*;

// Include the eight-byte discriminator in MagicBlock's commit-size check.
const _: () = assert!(8 + Market::INIT_SPACE <= 10_240 && 8 + Record::INIT_SPACE <= 10_240);

#[ephemeral]
#[program]
pub mod beat_the_ask {
    use super::*;

    /// A failed withdrawal must never require changing a user's balance to
    /// resume a market. These audits only advance a reconciliation counter.
    pub fn audit_market(ctx: Context<AuditMarket>) -> Result<()> {
        let market = &mut ctx.accounts.market;
        let vault = ctx.accounts.vault.to_account_info();
        let rent = Rent::get()?.minimum_balance(vault.data_len());
        let liability = market
            .members
            .iter()
            .map(|p| u64::from(p.balance))
            .sum::<u64>();
        require!(
            liability == u64::from(market.deposits) && vault.lamports() >= rent + liability * UNITS,
            Fault::Balance
        );
        market.audits = market.audits.checked_add(1).ok_or(Fault::Limit)?;
        Ok(())
    }
    pub fn audit_record(ctx: Context<AuditRecord>) -> Result<()> {
        let record = &mut ctx.accounts.record;
        custody::check_mint(&ctx.accounts.mint)?;
        custody::token_account(
            &ctx.accounts.custody,
            &record.mint,
            &record.key(),
            (!record.external) as u64,
        )?;
        record.audits = record.audits.checked_add(1).ok_or(Fault::Limit)?;
        Ok(())
    }

    pub fn initialize(ctx: Context<Initialize>, funding: u32) -> Result<()> {
        let authority = &ctx.accounts.authority;
        let market = &mut ctx.accounts.market;
        market.authority = authority.key();
        market.deposits = funding;
        market.register(authority.key(), funding)?;
        ctx.accounts.vault.market = market.key();
        deposit_units(
            authority,
            &ctx.accounts.vault,
            &ctx.accounts.system_program,
            funding,
        )
    }

    /// Only executable on the base layer, where both vault and book are writable.
    pub fn bank(ctx: Context<Bank>, withdraw: bool, amount: u32, nonce: u32) -> Result<()> {
        let player = &ctx.accounts.player;
        let market = &mut ctx.accounts.market;
        let vault = &ctx.accounts.vault;
        require!(amount > 0, Fault::Amount);
        let i = market.lookup(&player.key())?;
        market.members[i].authorize_cash(nonce)?;
        if withdraw {
            market.members[i].spend(amount)?;
            market.deposits = market.deposits.checked_sub(amount).ok_or(Fault::Limit)?;
            let lamports = u64::from(amount) * UNITS;
            vault.sub_lamports(lamports)?;
            player.add_lamports(lamports)?;
        } else {
            deposit_units(player, vault, &ctx.accounts.system_program, amount)?;
            market.deposits = market.deposits.checked_add(amount).ok_or(Fault::Limit)?;
            market.members[i].add(amount)?;
        }
        Ok(())
    }

    /// Atomically bind a mint created, filled and permanently capped in this
    /// base transaction. The record cannot trade until its first press.
    pub fn prepare(ctx: Context<Prepare>) -> Result<()> {
        custody::bind(
            &mut ctx.accounts.record,
            ctx.accounts.authority.key(),
            &ctx.accounts.mint,
            &ctx.accounts.custody,
        )
    }

    pub fn move_token(ctx: Context<StoreToken>, withdraw: bool, revision: u32) -> Result<()> {
        custody::move_unit(
            &mut ctx.accounts.record,
            &ctx.accounts.player,
            &ctx.accounts.mint,
            &ctx.accounts.custody,
            &ctx.accounts.wallet,
            &ctx.accounts.token_program,
            ctx.bumps.record,
            withdraw,
            revision,
        )
    }

    pub fn delegate_market(ctx: Context<DelegateMarket>) -> Result<()> {
        ctx.accounts.delegate_market(
            &ctx.accounts.authority,
            &[b"market", ctx.accounts.authority.key.as_ref()],
            DelegateConfig {
                validator: ctx.remaining_accounts.first().map(|a| a.key()),
                ..Default::default()
            },
        )?;
        Ok(())
    }
    pub fn delegate_record(ctx: Context<DelegateRecord>) -> Result<()> {
        {
            let bytes = ctx.accounts.record.try_borrow_data()?;
            let record = Record::try_deserialize(&mut &bytes[..])?;
            require_keys_eq!(
                record.authority,
                ctx.accounts.authority.key(),
                Fault::Market
            );
            require_keys_eq!(record.mint, ctx.accounts.mint.key(), Fault::Custody);
            require!(!record.external, Fault::Location);
        }
        ctx.accounts.delegate_record(
            &ctx.accounts.authority,
            &[b"record", ctx.accounts.mint.key.as_ref()],
            DelegateConfig {
                validator: ctx.remaining_accounts.first().map(|a| a.key()),
                ..Default::default()
            },
        )?;
        Ok(())
    }

    pub fn save_market(ctx: Context<SaveMarket>, release: bool) -> Result<()> {
        save(
            ctx.accounts.authority.to_account_info(),
            ctx.accounts.magic_context.to_account_info(),
            ctx.accounts.magic_program.to_account_info(),
            &[ctx.accounts.market.to_account_info()],
            release,
        )
    }
    pub fn save_record(ctx: Context<SaveRecord>, release: bool) -> Result<()> {
        save(
            ctx.accounts.authority.to_account_info(),
            ctx.accounts.magic_context.to_account_info(),
            ctx.accounts.magic_program.to_account_info(),
            &[ctx.accounts.record.to_account_info()],
            release,
        )
    }
    pub fn save_both(ctx: Context<SaveBoth>, release: bool) -> Result<()> {
        save(
            ctx.accounts.authority.to_account_info(),
            ctx.accounts.magic_context.to_account_info(),
            ctx.accounts.magic_program.to_account_info(),
            &[
                ctx.accounts.market.to_account_info(),
                ctx.accounts.record.to_account_info(),
            ],
            release,
        )
    }

    pub fn join(ctx: Context<Join>, gift: u32) -> Result<()> {
        require!(gift <= MAX_GIFT, Fault::Amount);
        let market = &mut ctx.accounts.market;
        market.members[0].spend(gift)?;
        market.register(ctx.accounts.player.key(), gift)
    }

    pub fn sample(ctx: Context<Observe>) -> Result<()> {
        ctx.accounts
            .market
            .observe([&ctx.accounts.btc, &ctx.accounts.eth, &ctx.accounts.sol])
    }

    pub fn press(
        ctx: Context<Play>,
        asset: u8,
        artwork: u8,
        mix: u8,
        title: [u8; 24],
        ask: u32,
        minimum: u32,
    ) -> Result<()> {
        let record = &mut ctx.accounts.record;
        let market = &mut ctx.accounts.market;
        record.recording = market.freeze(asset as usize)?;
        record.asset = asset;
        record.source = STREAM;
        record.finish_press(
            market,
            ctx.accounts.player.key(),
            title,
            artwork,
            mix,
            ask,
            minimum,
        )
    }

    pub fn press_archive(
        ctx: Context<Play>,
        asset: u8,
        artwork: u8,
        mix: u8,
        title: [u8; 24],
        ask: u32,
        minimum: u32,
        index: u8,
        recording: Recording,
    ) -> Result<()> {
        let record = &mut ctx.accounts.record;
        let market = &mut ctx.accounts.market;
        market.verify_archive(index, asset, &recording)?;
        record.recording = recording;
        record.asset = asset;
        record.source = ARCHIVED;
        record.finish_press(
            market,
            ctx.accounts.player.key(),
            title,
            artwork,
            mix,
            ask,
            minimum,
        )
    }

    pub fn list(ctx: Context<Play>, revision: u32, ms: u64, ask: u32, minimum: u32) -> Result<()> {
        validate_time(ms)?;
        let record = &mut ctx.accounts.record;
        record.validate(revision)?;
        record.owner_is(ctx.accounts.player.key())?;
        ctx.accounts.market.lookup(&ctx.accounts.player.key())?;
        record.editable(ms)?;
        if ask == 0 {
            record.listed()?;
        } else {
            require!(record.ask == 0, Fault::Listed);
        }
        record.terms(ask, minimum)
    }

    pub fn gift(ctx: Context<Play>, revision: u32, ms: u64, recipient: Pubkey) -> Result<()> {
        validate_time(ms)?;
        let record = &mut ctx.accounts.record;
        record.validate(revision)?;
        record.owner_is(ctx.accounts.player.key())?;
        record.editable(ms)?;
        require!(record.ask == 0, Fault::Listed);
        require_keys_neq!(record.owner, recipient, Fault::SelfTrade);
        ctx.accounts.market.lookup(&recipient)?;
        record.owner = recipient;
        record.terms(0, 0)
    }

    pub fn start(ctx: Context<Play>, revision: u32, ms: u64, lag: u16) -> Result<()> {
        validate_time(ms)?;
        let record = &mut ctx.accounts.record;
        record.validate(revision)?;
        let market = &mut ctx.accounts.market;
        let i = market.lookup(&ctx.accounts.player.key())?;
        record.start(&mut market.members[i], ms, lag)
    }

    /// The user's signature is verified in the preceding native instruction.
    /// The operator co-signs receipt time, never a grade or discount.
    pub fn tap(ctx: Context<Tap>, revision: u32, ms: u64, index: u8, lane: u8) -> Result<()> {
        validate_time(ms)?;
        let record = &mut ctx.accounts.record;
        record.validate(revision)?;
        let key = record.run.take.player;
        authenticate_tap(
            &ctx.accounts.instructions,
            &key,
            &record.key(),
            revision,
            record.run.starts_at,
            index,
            lane,
        )?;
        let market = &mut ctx.accounts.market;
        let i = market.lookup(&key)?;
        record.input(&mut market.members[i], ms, index, lane)
    }

    /// Cancel without a purchase, pass the best performance forward or keep
    /// an owner's overdub. Expiry never changes the public price or the owner.
    pub fn finish(ctx: Context<Play>, revision: u32, ms: u64, mode: u8) -> Result<()> {
        validate_time(ms)?;
        let record = &mut ctx.accounts.record;
        record.validate(revision)?;
        let key = ctx.accounts.player.key();
        if mode == 0 {
            record.run.check(key, ms)?;
        } else {
            record.run.finished(key, ms)?;
            if mode == 1 {
                record.listed()?;
                require!(
                    record.run.take.points > record.assist.points,
                    Fault::NoImprovement
                );
                record.assist = record.run.take;
            } else {
                require!(mode == 2 && record.ask == 0, Fault::Terms);
                record.owner_is(key)?;
                require!(record.run.take.points > 0, Fault::NoImprovement);
                let take = record.run.take;
                record.cut(take, Take::default());
            }
        }
        let market = &mut ctx.accounts.market;
        let i = market.lookup(&key)?;
        record.release(&mut market.members[i])
    }

    pub fn buy(
        ctx: Context<Play>,
        revision: u32,
        ms: u64,
        played: bool,
        expected: u32,
    ) -> Result<()> {
        validate_time(ms)?;
        let record = &mut ctx.accounts.record;
        record.validate(revision)?;
        record.purchase(
            &mut ctx.accounts.market,
            ctx.accounts.player.key(),
            ms,
            played,
            expected,
        )
    }
}

fn deposit_units<'info>(
    player: &Signer<'info>,
    vault: &Account<'info, Vault>,
    system: &Program<'info, System>,
    amount: u32,
) -> Result<()> {
    require!(amount > 0, Fault::Amount);
    anchor_lang::system_program::transfer(
        CpiContext::new(
            system.key(),
            anchor_lang::system_program::Transfer {
                from: player.to_account_info(),
                to: vault.to_account_info(),
            },
        ),
        u64::from(amount) * UNITS,
    )
}

fn save<'info>(
    operator: AccountInfo<'info>,
    context: AccountInfo<'info>,
    magic: AccountInfo<'info>,
    accounts: &[AccountInfo<'info>],
    release: bool,
) -> Result<()> {
    let builder = MagicIntentBundleBuilder::new(operator, context, magic);
    if release {
        builder.commit_and_undelegate(accounts).build_and_invoke()?;
    } else {
        builder.commit(accounts).build_and_invoke()?;
    }
    Ok(())
}
