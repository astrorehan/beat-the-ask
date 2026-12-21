import { createDedicatedWallet } from './target.mjs';
const testKey = createDedicatedWallet().publicKey;
console.log('Isolated test operator · ' + testKey.toBase58());
console.log('Only devnet test tokens belong here. Never send real SOL.');
