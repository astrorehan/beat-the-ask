use crate::{errors::Fault, rhythm::*};
use anchor_lang::prelude::*;

pub const MAX_GUESTS: usize = 128;
pub const MAX_TERMS: u32 = 100_000;
pub const UNITS: u64 = 100; // lamports per 0.01 credit
pub const MAX_GIFT: u32 = 38_400;
pub const QUICK_RELEASE: u64 = 6_000;
pub const TAPE_LEN: usize = 32;
pub const ARCHIVED: u8 = 1;
pub const STREAM: u8 = 2;

#[account]
#[derive(InitSpace)]
pub struct Vault {
    pub market: Pubkey,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Default, InitSpace)]
pub struct Member {
    pub key: Pubkey,
    pub balance: u32,
    pub cash_nonce: u32,
    pub active: u32,
    pub until: u64,
    pub royalties: u64,
}

impl Member {
    pub fn add(&mut self, amount: u32) -> Result<()> {
        self.balance = self.balance.checked_add(amount).ok_or(Fault::Limit)?;
        Ok(())
    }
    pub fn spend(&mut self, amount: u32) -> Result<()> {
        self.balance = self.balance.checked_sub(amount).ok_or(Fault::Balance)?;
        Ok(())
    }
    pub fn authorize_cash(&mut self, nonce: u32) -> Result<()> {
        require_eq!(self.cash_nonce, nonce, Fault::Replay);
        self.cash_nonce = nonce.checked_add(1).ok_or(Fault::Limit)?;
        Ok(())
    }
    pub fn unlock(&mut self, serial: u32) {
        if self.active == serial {
            self.active = 0;
            self.until = 0;
        }
    }
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, Default, InitSpace)]
pub struct Sample {
    pub ms: u64,
    pub rates: [u64; 3],
}

#[account]
#[derive(InitSpace)]
pub struct Market {
    pub authority: Pubkey,
    pub audits: u32,
    pub issued: u32,
    pub trade_count: u32,
    pub deposits: u32,
    pub archive_mask: u64,
    pub live_end: [u64; 3],
    pub write_head: u8,
    pub available: u8,
    pub tape: [Sample; TAPE_LEN],
    #[max_len(128)]
    pub members: Vec<Member>,
}

impl Market {
    pub fn lookup(&self, key: &Pubkey) -> Result<usize> {
        self.members
            .iter()
            .position(|m| &m.key == key)
            .ok_or_else(|| error!(Fault::UnknownGuest))
    }

    pub fn register(&mut self, key: Pubkey, balance: u32) -> Result<()> {
        require!(self.members.len() < MAX_GUESTS, Fault::Capacity);
        require!(
            !self.members.iter().any(|m| m.key == key),
            Fault::DuplicateGuest
        );
        self.members.push(Member {
            key,
            balance,
            ..Default::default()
        });
        Ok(())
    }
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, Default, InitSpace)]
pub struct Recording {
    pub first_ms: u64,
    pub intervals: [u16; 32],
    pub prices: [u64; 32],
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, Default, InitSpace)]
pub struct Take {
    pub player: Pubkey,
    pub notes: [u8; 32],
    pub points: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, Default, InitSpace)]
pub struct Run {
    pub take: Take,
    pub starts_at: u64,
    pub lag_ms: u16,
    pub attempted: u32,
}

impl Run {
    pub fn ends(&self) -> u64 {
        self.starts_at + DURATION
    }
    pub fn expires(&self) -> u64 {
        if self.attempted == 0 {
            self.starts_at.saturating_sub(COUNT_IN) + QUICK_RELEASE
        } else {
            self.ends() + WINDOW
        }
    }
    pub fn live(&self, ms: u64) -> bool {
        self.starts_at != 0 && ms < self.expires()
    }
    pub fn check(&self, key: Pubkey, ms: u64) -> Result<()> {
        require!(self.live(ms), Fault::Expired);
        require_keys_eq!(key, self.take.player, Fault::Player);
        Ok(())
    }
    pub fn finished(&self, key: Pubkey, ms: u64) -> Result<()> {
        self.check(key, ms)?;
        require!(ms >= self.ends(), Fault::Early);
        Ok(())
    }
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, Default, InitSpace)]
pub struct Sale {
    pub seller: Pubkey,
    pub buyer: Pubkey,
    pub helper: Pubkey,
    pub when: u64,
    pub original: u32,
    pub minimum: u32,
    pub price: u32,
    pub reward: u32,
    pub score: u8,
    pub assistance: u8,
}

#[account]
#[derive(InitSpace)]
pub struct Record {
    pub authority: Pubkey,
    pub audits: u32,
    pub mint: Pubkey,
    pub custody: Pubkey,
    pub artist: Pubkey,
    pub owner: Pubkey,
    pub serial: u32,
    pub revision: u32,
    pub external: bool,
    pub source: u8,
    pub asset: u8,
    pub artwork: u8,
    pub mix: u8,
    pub title: [u8; 24],
    pub recording: Recording,
    pub lanes: u64,
    pub ask: u32,
    pub minimum: u32,
    pub assist: Take,
    pub run: Run,
    pub lead: Take,
    pub backing: Take,
    pub trades: u32,
    pub sale: Sale,
}

impl Record {
    pub fn validate(&self, revision: u32) -> Result<()> {
        require!(self.source != 0 && !self.external, Fault::Unavailable);
        require_eq!(self.revision, revision, Fault::Revision);
        Ok(())
    }
    pub fn owner_is(&self, key: Pubkey) -> Result<()> {
        require_keys_eq!(self.owner, key, Fault::Owner);
        Ok(())
    }
    pub fn listed(&self) -> Result<()> {
        require!(self.ask > 0, Fault::Unlisted);
        Ok(())
    }
    pub fn editable(&self, ms: u64) -> Result<()> {
        require!(!self.run.live(ms), Fault::Reserved);
        Ok(())
    }
    pub fn bump_version(&mut self) -> Result<()> {
        self.revision = self.revision.checked_add(1).ok_or(Fault::Limit)?;
        Ok(())
    }
    pub fn terms(&mut self, ask: u32, minimum: u32) -> Result<()> {
        if ask != 0 || minimum != 0 {
            require!(
                minimum >= 100
                    && ask <= MAX_TERMS
                    && ask >= minimum.saturating_add(200)
                    && ask % 100 == 0
                    && minimum % 100 == 0,
                Fault::Terms
            );
        }
        self.ask = ask;
        self.minimum = minimum;
        self.assist = Take::default();
        self.run = Run::default();
        self.bump_version()
    }
    pub fn finish_press(
        &mut self,
        market: &mut Market,
        artist: Pubkey,
        title: [u8; 24],
        artwork: u8,
        mix: u8,
        ask: u32,
        minimum: u32,
    ) -> Result<()> {
        require!(self.serial == 0, Fault::Pressed);
        let n = title.iter().position(|&v| v == 0).unwrap_or(24);
        require!(
            artwork < 8
                && mix < 3
                && n > 0
                && title[0] != b' '
                && title[n - 1] != b' '
                && title[..n]
                    .iter()
                    .all(|v| v.is_ascii_alphanumeric() || b" -'.!?".contains(v))
                && title[n..].iter().all(|v| *v == 0),
            Fault::Metadata
        );
        market.lookup(&artist)?;
        market.issued = market.issued.checked_add(1).ok_or(Fault::Limit)?;
        self.serial = market.issued;
        self.artist = artist;
        self.owner = artist;
        self.artwork = artwork;
        self.mix = mix;
        self.title = title;
        self.lanes = chart(&self.recording.prices);
        self.terms(ask, minimum)
    }

    pub fn start(&mut self, member: &mut Member, ms: u64, lag: u16) -> Result<()> {
        self.editable(ms)?;
        if self.owner == member.key {
            require!(self.ask == 0, Fault::SelfTrade);
        } else {
            self.listed()?;
        }
        require!(member.until <= ms, Fault::Busy);
        require!(lag <= MAX_LAG, Fault::Timing);
        self.run = Run {
            starts_at: ms + COUNT_IN,
            lag_ms: lag,
            take: Take {
                player: member.key,
                ..Take::default()
            },
            attempted: 0,
        };
        member.active = self.serial;
        member.until = self.run.expires();
        self.bump_version()
    }

    pub fn input(&mut self, member: &mut Member, ms: u64, index: u8, lane: u8) -> Result<()> {
        let run = &mut self.run;
        run.check(member.key, ms)?;
        require!(
            member.active == self.serial && ms < run.ends(),
            Fault::Expired
        );
        require!(index < 32 && lane < 4, Fault::Timing);
        let bit = 1u32 << index;
        require!(run.attempted & bit == 0, Fault::Attempt);
        let expected = run.starts_at + BEAT * u64::from(index);
        let correct = ((self.lanes >> (2 * index)) & 3) == u64::from(lane);
        let (note, points) = strike(ms.saturating_sub(run.lag_ms.into()), expected, correct)?;
        run.attempted |= bit;
        run.take.notes[index as usize] = note;
        run.take.points += points;
        member.until = run.expires();
        Ok(())
    }

    pub fn release(&mut self, member: &mut Member) -> Result<()> {
        member.unlock(self.serial);
        self.run = Run::default();
        self.bump_version()
    }

    // Side A stays intact. The new performer's voice leads, and the saved
    // player's voice answers it. A straight purchase can preserve a prior duet.
    pub fn cut(&mut self, lead: Take, other: Take) {
        if lead.points == 0 && other.points == 0 {
            return;
        }
        let primary = if lead.points > 0 { lead } else { other };
        let secondary = [other, self.lead, self.backing]
            .into_iter()
            .find(|t| t.points > 0 && t.player != primary.player)
            .unwrap_or_default();
        self.lead = primary;
        self.backing = secondary;
    }

    pub fn purchase(
        &mut self,
        market: &mut Market,
        buyer: Pubkey,
        ms: u64,
        played: bool,
        expected: u32,
    ) -> Result<()> {
        self.listed()?;
        require_keys_neq!(self.owner, buyer, Fault::SelfTrade);
        let take = if played {
            self.run.finished(buyer, ms)?;
            self.run.take
        } else {
            self.editable(ms)?;
            Take::default()
        };
        let (price, contribution) = quote(self.ask, self.minimum, self.assist.points, take.points);
        require_eq!(price, expected, Fault::Quote);
        let seller = self.owner;
        let helper = self.assist.player;
        let reward = if helper != buyer && helper != seller && helper != Pubkey::default() {
            contribution
        } else {
            0
        };
        let src = market.lookup(&buyer)?;
        let dst = market.lookup(&seller)?;
        market.members[src].spend(price)?;
        if played {
            market.members[src].unlock(self.serial);
        }
        market.members[dst].add(price - reward)?;
        if reward > 0 {
            let i = market.lookup(&helper)?;
            let p = &mut market.members[i];
            p.add(reward)?;
            p.royalties = p.royalties.checked_add(reward as u64).ok_or(Fault::Limit)?;
        }
        self.cut(take, self.assist);
        self.sale = Sale {
            seller,
            buyer,
            helper,
            when: ms,
            original: self.ask,
            minimum: self.minimum,
            price,
            reward,
            score: take.points,
            assistance: self.assist.points,
        };
        self.owner = buyer;
        self.trades = self.trades.checked_add(1).ok_or(Fault::Limit)?;
        market.trade_count = market.trade_count.checked_add(1).ok_or(Fault::Limit)?;
        self.terms(0, 0)
    }
}
