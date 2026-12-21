//! Musical and economic rules. All monetary arithmetic is in hundredths of a credit.
use crate::errors::Fault;
use anchor_lang::prelude::*;
use solana_instructions_sysvar::{load_current_index_checked, load_instruction_at_checked};

pub const NOTES: usize = 32;
pub const COUNT_IN: u64 = 2_500;
pub const WINDOW: u64 = 40_000;
pub const BEAT: u64 = 500;
pub const DURATION: u64 = NOTES as u64 * BEAT;
pub const MAX_LAG: u16 = 135;
const PERFECT: u64 = 90;
const GOOD: u64 = 180;

/// Pack four equal-size lanes in time order, low two bits first. Rank eight
/// prices at a time. Fixed tiebreaks make even a completely flat tape playable.
pub fn chart(prices: &[u64; NOTES]) -> u64 {
    let mut result = [0u8; NOTES];
    for base in (0..NOTES).step_by(8) {
        for i in 0..8 {
            let mut rank = 0;
            for j in 0..8 {
                let before = prices[base + j] < prices[base + i]
                    || (prices[base + j] == prices[base + i] && (5 * j + 3) % 8 < (5 * i + 3) % 8);
                rank += before as u8;
            }
            result[base + i] = rank / 2;
        }
        if base > 0 {
            for p in base..base + 2 {
                if result[p] == result[p - 1] && result[p] == result[p - 2] {
                    // A block contains exactly two of each lane. A replacement
                    // always exists, and a swap preserves that distribution.
                    let mut best = p;
                    let mut distance = 4;
                    for j in p + 1..base + 8 {
                        let diff = result[p].abs_diff(result[j]);
                        if diff != 0 && diff < distance {
                            distance = diff;
                            best = j;
                        }
                    }
                    result.swap(p, best);
                }
            }
        }
    }
    result
        .iter()
        .enumerate()
        .fold(0, |packed, (i, n)| packed | ((*n as u64) << (2 * i)))
}

/// A zero is silence. Other bytes place the strike on either side of 91,
/// quantized away from zero in 2 ms steps to preserve the grading threshold.
pub fn strike(observed: u64, target: u64, correct: bool) -> Result<(u8, u8)> {
    let error = observed.abs_diff(target);
    require!(error < BEAT / 2, Fault::Timing);
    if !correct || error > GOOD {
        return Ok((0, 0));
    }
    let units = error.div_ceil(2) as u8;
    let note = if observed < target {
        91 - units
    } else {
        91 + units
    };
    Ok((note, if error <= PERFECT { 2 } else { 1 }))
}

pub fn public_quote(ask: u32, minimum: u32, assistance: u8) -> u32 {
    ask - (ask - minimum) * u32::from(assistance) / 128
}

/// (what buyer pays, what helper earns). The seller receives the difference.
/// Only the extra saving caused by assistance enters the helper calculation.
pub fn quote(ask: u32, minimum: u32, assistance: u8, score: u8) -> (u32, u32) {
    let discounted = |start: u32| start - (start - minimum) * u32::from(score) / 64;
    let price = discounted(public_quote(ask, minimum, assistance));
    (price, (discounted(ask) - price) / 10)
}

pub fn validate_time(ms: u64) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    require!(
        now > 0 && (ms / 1000).abs_diff(now as u64) <= 1,
        Fault::Clock
    );
    Ok(())
}

const VERIFY: Pubkey = pubkey!("Ed25519SigVerify111111111111111111111111111");
/// Solana's Ed25519 precompile verifies exactly one in-instruction signature.
/// Reject all cross-instruction offsets, padding, skipped checks, and extra bytes.
/// Bytes 112..204 are a fixed-size, domain-separated player intention.
pub fn authenticate_tap(
    sysvar: &AccountInfo,
    player: &Pubkey,
    record: &Pubkey,
    revision: u32,
    starts_at: u64,
    index: u8,
    lane: u8,
) -> Result<()> {
    let cursor = load_current_index_checked(sysvar)?;
    require!(cursor > 0, Fault::TapSignature);
    let prev = load_instruction_at_checked(usize::from(cursor) - 1, sysvar)?;
    let d = &prev.data;
    const HEADER: [u8; 16] = [
        1, 0, 48, 0, 255, 255, 16, 0, 255, 255, 112, 0, 92, 0, 255, 255,
    ];
    require!(
        prev.program_id == VERIFY
            && prev.accounts.is_empty()
            && d.len() == 204
            && d[..16] == HEADER
            && &d[16..48] == player.as_ref(),
        Fault::TapSignature
    );
    let m = &d[112..];
    require!(
        &m[..14] == b"BEATTHEASK:T1:"
            && &m[14..46] == crate::ID.as_ref()
            && &m[46..78] == record.as_ref()
            && m[78..82] == revision.to_le_bytes()
            && m[82..90] == starts_at.to_le_bytes()
            && m[90] == index
            && m[91] == lane,
        Fault::TapSignature
    );
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn settlement_is_conservative() {
        for spread in 2..=999 {
            for assistance in 0..=64 {
                let mut last = u32::MAX;
                for score in 0..=64 {
                    let (paid, help) = quote(100 + spread * 100, 100, assistance, score);
                    assert!(paid >= 100 + help && paid <= last);
                    assert!(help * 10 <= paid - 100);
                    if score == 64 {
                        assert_eq!((paid, help), (100, 0));
                    }
                    if assistance > 0 {
                        let (prior, reward) = quote(100 + spread * 100, 100, assistance - 1, score);
                        assert!(prior >= paid && reward <= help);
                    }
                    last = paid;
                }
            }
        }
        assert_eq!(quote(12800, 6400, 40, 32), (8600, 100));
    }

    #[test]
    fn presses_always_keep_four_playable_lanes() {
        let mut x = 1u64;
        for n in 0..1200 {
            let mut prices = [0; 32];
            for (i, v) in prices.iter_mut().enumerate() {
                x = x.wrapping_mul(6364136223846793005).wrapping_add(1);
                *v = match n {
                    0 => 100,
                    1 => i as u64,
                    2 => 32 - i as u64,
                    _ => x % n,
                };
            }
            let bits = chart(&prices);
            let lanes: Vec<_> = (0..32).map(|i| ((bits >> (2 * i)) & 3) as u8).collect();
            for lane in 0..4 {
                assert_eq!(lanes.iter().filter(|v| **v == lane).count(), 8);
            }
            assert!(lanes.windows(3).all(|a| a[0] != a[1] || a[1] != a[2]));
        }
    }

    #[test]
    fn timing_bytes_preserve_score() {
        for delta in -249i32..=249 {
            let (v, points) = strike((500 + delta) as u64, 500, true).unwrap();
            assert_eq!(
                points,
                (delta.abs() <= 90) as u8 + (delta.abs() <= 180) as u8
            );
            if v != 0 {
                assert!((2 * (v as i32 - 91) - delta).abs() <= 1);
            }
        }
        assert!(strike(249, 500, true).is_err());
        assert_eq!(strike(500, 500, false).unwrap(), (0, 0));
    }
}
