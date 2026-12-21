import { sha256 } from '@noble/hashes/sha2';
import { bytesToHex } from '@noble/hashes/utils';

// This is the existing bta.arcade.v1 pressing ID. Include the terms so a
// relisted or custom pressing can't offer a race at a different price.
export function cutDigest({ serial, title, artwork, mix, ask, minimum, asset, firstMs, prices }) {
  const fields = [serial - 1, title, artwork, mix, ask / 100, minimum / 100, asset, firstMs, prices];
  return bytesToHex(sha256(new TextEncoder().encode(JSON.stringify(fields))));
}

export function arcadeCut(record, catalog = __ARCADE_CUTS__) {
  const expected = catalog[record.serial - 1];
  return record.source === 1 && expected && expected === cutDigest(record) ? expected : null;
}
