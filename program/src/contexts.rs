use super::*;

#[derive(Accounts)]
pub struct AuditMarket<'info> {
    pub authority: Signer<'info>,
    #[account(mut,has_one=authority)]
    pub market: Box<Account<'info, Market>>,
    #[account(has_one=market,seeds=[b"vault",market.key().as_ref()],bump)]
    pub vault: Account<'info, Vault>,
}

#[derive(Accounts)]
pub struct AuditRecord<'info> {
    pub authority: Signer<'info>,
    #[account(mut,has_one=authority,has_one=mint,has_one=custody)]
    pub record: Box<Account<'info, Record>>,
    /// CHECK: Verified against the bound public key and decoded as an SPL mint.
    pub mint: UncheckedAccount<'info>,
    /// CHECK: Bound to the record and verified as an SPL account in audit_record.
    pub custody: UncheckedAccount<'info>,
}

#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,
    #[account(init,payer=authority,space=8+Market::INIT_SPACE,seeds=[b"market",authority.key().as_ref()],bump)]
    pub market: Box<Account<'info, Market>>,
    #[account(init,payer=authority,space=8+Vault::INIT_SPACE,seeds=[b"vault",market.key().as_ref()],bump)]
    pub vault: Account<'info, Vault>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Bank<'info> {
    #[account(mut)]
    pub player: Signer<'info>,
    #[account(mut)]
    pub market: Box<Account<'info, Market>>,
    #[account(mut,has_one=market,seeds=[b"vault",market.key().as_ref()],bump)]
    pub vault: Account<'info, Vault>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Prepare<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,
    /// CHECK: The standard SPL mint is fully unpacked and checked by custody::bind.
    pub mint: UncheckedAccount<'info>,
    /// CHECK: Mint, custody owner, amount, delegates and authority are checked by custody::bind.
    pub custody: UncheckedAccount<'info>,
    #[account(init,payer=authority,space=8+Record::INIT_SPACE,seeds=[b"record",mint.key().as_ref()],bump)]
    pub record: Box<Account<'info, Record>>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct StoreToken<'info> {
    pub player: Signer<'info>,
    /// CHECK: The exact mint and its supply are verified again at each movement.
    pub mint: UncheckedAccount<'info>,
    #[account(mut,seeds=[b"record",mint.key().as_ref()],bump)]
    pub record: Box<Account<'info, Record>>,
    /// CHECK: The bound SPL account is checked in the handler.
    #[account(mut)]
    pub custody: UncheckedAccount<'info>,
    /// CHECK: The owner, mint and balance are checked in the handler.
    #[account(mut)]
    pub wallet: UncheckedAccount<'info>,
    /// CHECK: CPI is restricted to the original SPL token program.
    #[account(address=spl_token_interface::ID,executable)]
    pub token_program: UncheckedAccount<'info>,
}

#[delegate]
#[derive(Accounts)]
pub struct DelegateMarket<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,
    /// CHECK: Market PDA bound to the sole operator. Delegation checks program ownership.
    #[account(mut,del,seeds=[b"market",authority.key().as_ref()],bump)]
    pub market: UncheckedAccount<'info>,
}

#[delegate]
#[derive(Accounts)]
pub struct DelegateRecord<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,
    /// CHECK: Seed for the already initialized record.
    pub mint: UncheckedAccount<'info>,
    /// CHECK: Deserialized and checked for operator and mint before delegation.
    #[account(mut,del,seeds=[b"record",mint.key().as_ref()],bump)]
    pub record: UncheckedAccount<'info>,
}

#[commit]
#[derive(Accounts)]
pub struct SaveMarket<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,
    #[account(mut,has_one=authority)]
    pub market: Box<Account<'info, Market>>,
}

#[commit]
#[derive(Accounts)]
pub struct SaveRecord<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,
    #[account(mut,has_one=authority)]
    pub record: Box<Account<'info, Record>>,
}

#[commit]
#[derive(Accounts)]
pub struct SaveBoth<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,
    #[account(mut,has_one=authority)]
    pub market: Box<Account<'info, Market>>,
    #[account(mut,has_one=authority)]
    pub record: Box<Account<'info, Record>>,
}

#[derive(Accounts)]
pub struct Join<'info> {
    pub authority: Signer<'info>,
    pub player: Signer<'info>,
    #[account(mut,has_one=authority)]
    pub market: Box<Account<'info, Market>>,
}

#[derive(Accounts)]
pub struct Observe<'info> {
    pub authority: Signer<'info>,
    #[account(mut,has_one=authority)]
    pub market: Box<Account<'info, Market>>,
    /// CHECK: Fixed Pyth Lazer feed, program owner, ID and time checked in oracle.rs.
    pub btc: UncheckedAccount<'info>,
    /// CHECK: Fixed Pyth Lazer feed, program owner, ID and time checked in oracle.rs.
    pub eth: UncheckedAccount<'info>,
    /// CHECK: Fixed Pyth Lazer feed, program owner, ID and time checked in oracle.rs.
    pub sol: UncheckedAccount<'info>,
}

#[derive(Accounts)]
pub struct Play<'info> {
    pub authority: Signer<'info>,
    pub player: Signer<'info>,
    #[account(mut,has_one=authority)]
    pub market: Box<Account<'info, Market>>,
    #[account(mut,has_one=authority)]
    pub record: Box<Account<'info, Record>>,
}

#[derive(Accounts)]
pub struct Tap<'info> {
    pub authority: Signer<'info>,
    #[account(mut,has_one=authority)]
    pub market: Box<Account<'info, Market>>,
    #[account(mut,has_one=authority)]
    pub record: Box<Account<'info, Record>>,
    /// CHECK: Sysvar address fixed below, only the previous signature instruction is accepted.
    #[account(address=solana_instructions_sysvar::ID)]
    pub instructions: UncheckedAccount<'info>,
}
