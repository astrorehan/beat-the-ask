use anchor_lang::prelude::*;

#[error_code]
pub enum Fault {
    #[msg("This guest is already registered.")]
    DuplicateGuest,
    #[msg("Sign in to this market before playing.")]
    UnknownGuest,
    #[msg("This demo room has reached its guest limit.")]
    Capacity,
    #[msg("There is not enough available balance for this transaction.")]
    Balance,
    #[msg("The amount is outside the supported range.")]
    Amount,
    #[msg("This action has already been used or the account has changed.")]
    Replay,
    #[msg("This record belongs to another market.")]
    Market,
    #[msg("This record was updated. Check the new terms before continuing.")]
    Revision,
    #[msg("This record has already been pressed.")]
    Pressed,
    #[msg("Pick a pressed record that is still held in the shop.")]
    Unavailable,
    #[msg("The record or its title is not valid.")]
    Metadata,
    #[msg("The pressing does not match an approved archived recording.")]
    Archive,
    #[msg("This moment has already been pressed. Try a new one.")]
    DuplicatePress,
    #[msg("The price feed is not the configured MagicBlock oracle.")]
    Oracle,
    #[msg("The price update is stale or out of sequence.")]
    Stale,
    #[msg("The press needs 32 fresh samples. Please try again shortly.")]
    Warming,
    #[msg("The signed time is outside the permitted on-chain window.")]
    Clock,
    #[msg("Only this record's owner can do that.")]
    Owner,
    #[msg("You already own this record.")]
    SelfTrade,
    #[msg("The record must be off the market first.")]
    Listed,
    #[msg("This record is not for sale.")]
    Unlisted,
    #[msg("Use whole credits, a minimum of at least 1 and a price 2 to 999 credits higher.")]
    Terms,
    #[msg("Another player is playing this record right now.")]
    Reserved,
    #[msg("Finish or leave your current play before starting another.")]
    Busy,
    #[msg("The play window has ended.")]
    Expired,
    #[msg("This play belongs to another guest.")]
    Player,
    #[msg("The last note has not finished yet.")]
    Early,
    #[msg("That input is outside its beat or uses an unknown key.")]
    Timing,
    #[msg("That beat has already been attempted.")]
    Attempt,
    #[msg("A verified player signature on this exact note is required.")]
    TapSignature,
    #[msg("A higher score is needed to replace the saved take.")]
    NoImprovement,
    #[msg("The purchase price has changed. Review it again.")]
    Quote,
    #[msg("Single-supply mint or token custody check failed.")]
    Custody,
    #[msg("The token account must belong to the signing owner.")]
    TokenOwner,
    #[msg("The record is already in that location.")]
    Location,
    #[msg("An arithmetic limit was reached.")]
    Limit,
}
