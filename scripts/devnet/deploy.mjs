// No default wallet, no mainnet, no upgrade path, no public broadcast
// without an explicit command-line choice and the network identity check.
import { dedicatedWallet, authorityFile, bufferFile, dir, base, ensure } from './target.mjs';
import { deployFresh } from './loader.mjs';
try {
  ensure(
    process.argv.slice(2).join(' ') === '--broadcast-devnet',
    'Deployment disabled. Run npm run devnet:check to inspect readiness.',
  );
  dedicatedWallet();
  const installed = await deployFresh({
    rpc: base,
    payerFile: authorityFile,
    working: dir,
    bufferFile,
    devnet: true,
  });
  console.log('Installed byte-for-byte on devnet · ' + installed.binary);
  console.log('https://explorer.solana.com/tx/' + installed.signature + '?cluster=devnet');
  console.log('Deployment alone is not a MagicBlock integration proof.');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
