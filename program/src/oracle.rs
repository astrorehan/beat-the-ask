//! A 16 second roll of MagicBlock Pyth Lazer quotes. Read the feed PDAs in
//! the instruction, never accept prices submitted by a live player.
use crate::{archives::ARCHIVES, errors::Fault, state::*};
use anchor_lang::prelude::*;

const AUTHORITY: Pubkey = pubkey!("PriCems5tHihc6UDXDjzjeawomAwBduWMGAi8ZUjppd");
const FEEDS: [Pubkey; 3] = [
    pubkey!("71wtTRDY8Gxgw56bXFt2oc6qeAbTxzStdNiC425Z51sr"), // BTC/USD, feed 1
    pubkey!("5vaYr1hpv8yrSpu8w3K95x22byYxUJCCNCSYJtqVWPvG"), // ETH/USD, feed 2
    pubkey!("ENYwebBThHzmzwPLAQvCucUTsjyfBSZdD9ViXksS4jPu"), // SOL/USD, feed 6
];

fn read(info: &AccountInfo, index: usize) -> Result<(u64, u64)> {
    require_keys_eq!(*info.owner, AUTHORITY, Fault::Oracle);
    require_keys_eq!(info.key(), FEEDS[index], Fault::Oracle);
    let data = info.try_borrow_data()?;
    require!(
        data.len() >= 141 && data[40] == 1 && &data[41..73] == FEEDS[index].as_ref(),
        Fault::Oracle
    );
    // These three Lazer IDs use scale 10^-8 from the feed registry. The
    // account's positive exponent is not the human-readable multiplier.
    let price = i64::from_le_bytes(data[73..81].try_into().unwrap());
    let seconds = u64::from_le_bytes(data[93..101].try_into().unwrap());
    let ms = u64::from_le_bytes(data[133..141].try_into().unwrap());
    require!(price > 0 && seconds == ms / 1000, Fault::Oracle);
    Ok((ms, price as u64))
}

fn fresh(ms: u64) -> Result<()> {
    let now = Clock::get()?.unix_timestamp as u64;
    require!(ms / 1000 <= now + 1 && now <= ms / 1000 + 3, Fault::Stale);
    Ok(())
}

impl Market {
    pub fn observe(&mut self, feeds: [&AccountInfo; 3]) -> Result<()> {
        let mut sample = Sample::default();
        for (i, feed) in feeds.into_iter().enumerate() {
            let (ms, price) = read(feed, i)?;
            if i == 0 {
                sample.ms = ms;
            }
            // Each sample represents one simultaneous update of all three feeds.
            require_eq!(ms, sample.ms, Fault::Stale);
            sample.rates[i] = price;
        }
        fresh(sample.ms)?;
        let index = self.write_head as usize;
        if self.available > 0 {
            let prior = self.tape[(index + 31) % 32].ms;
            require!(
                sample.ms / 500 > prior / 500 && sample.ms >= prior + 200,
                Fault::Stale
            );
            if sample.ms > prior + 800 {
                self.available = 0;
            }
        }
        self.tape[index] = sample;
        self.write_head = (self.write_head + 1) % 32;
        self.available = (self.available + 1).min(32);
        Ok(())
    }

    pub fn freeze(&mut self, asset: usize) -> Result<Recording> {
        require!(self.available == 32 && asset < 3, Fault::Warming);
        let start = self.write_head as usize;
        let end = self.tape[(start + 31) % 32].ms;
        fresh(end)?;
        require!(end > self.live_end[asset], Fault::DuplicatePress);
        let mut recording = Recording {
            first_ms: self.tape[start].ms,
            ..Recording::default()
        };
        for i in 0..32 {
            let row = &self.tape[(start + i) % 32];
            recording.intervals[i] = (row.ms - recording.first_ms)
                .try_into()
                .map_err(|_| error!(Fault::Stale))?;
            recording.prices[i] = row.rates[asset];
        }
        self.live_end[asset] = end;
        Ok(recording)
    }

    pub fn verify_archive(&mut self, index: u8, asset: u8, recording: &Recording) -> Result<()> {
        require!(
            (index as usize) < ARCHIVES.len() && asset < 3,
            Fault::Archive
        );
        let flag = 1u64 << index;
        require!(self.archive_mask & flag == 0, Fault::DuplicatePress);
        let mut raw = Vec::with_capacity(Recording::INIT_SPACE);
        recording.serialize(&mut raw)?;
        let actual = solana_sha256_hasher::hashv(&[b"bta.archive.v1", &[asset], &raw]);
        require!(
            actual.to_bytes() == ARCHIVES[index as usize],
            Fault::Archive
        );
        self.archive_mask |= flag;
        Ok(())
    }
}
