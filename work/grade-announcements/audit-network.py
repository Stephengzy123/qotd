from pathlib import Path
root=Path('/Users/stephengzy/Documents/Codex/2026-11-15/get-x20/mysgs-ai/website')
p=root/'src/sources/helpers.js';t=p.read_text();a=t.index('function isPrivateIp(');b=t.index('\n/** Refuse',a);t=t[:a]+'''const blockedAddresses = new net.BlockList();
for (const [address, prefix] of [
  ['0.0.0.0',8], ['10.0.0.0',8], ['127.0.0.0',8], ['169.254.0.0',16],
  ['172.16.0.0',12], ['192.168.0.0',16], ['100.64.0.0',10], ['224.0.0.0',3],
]) blockedAddresses.addSubnet(address, prefix, 'ipv4');
for (const [address, prefix] of [['::',128],['::1',128],['fc00::',7],['fe80::',10],['ff00::',8]]) {
  blockedAddresses.addSubnet(address, prefix, 'ipv6');
}
export function isPrivateIp(ip) {
  const family = net.isIP(ip);
  return !family || blockedAddresses.check(ip, family === 4 ? 'ipv4' : 'ipv6');
}
''' +t[b:];t=t.replace("const addrs = net.isIP(u.hostname) ? [{ address: u.hostname }] : await dns.lookup(u.hostname, { all: true });", "const host = u.hostname.replace(/^\\[|\\]$/g, '');\n    const addrs = net.isIP(host) ? [{ address: host }] : await dns.lookup(host, { all: true });");p.write_text(t)
(root/'test/source-network.test.js').write_text('''import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
process.env.DATA_DIR=fs.mkdtempSync(path.join(os.tmpdir(),'mysgs-network-'));
const {isPrivateIp,fetchText}=await import('../src/sources/helpers.js');
test('private-address checks cover expanded and mapped IPv6 forms',()=>{
 for(const ip of ['127.0.0.1','10.1.2.3','169.254.169.254','::1','0:0:0:0:0:0:0:1','::ffff:127.0.0.1','::ffff:7f00:1','0:0:0:0:0:ffff:7f00:1','fd12::1','fe80::1','ff02::1'])assert.equal(isPrivateIp(ip),true,ip);
 for(const ip of ['8.8.8.8','2606:4700:4700::1111','::ffff:808:808'])assert.equal(isPrivateIp(ip),false,ip);
});
test('source fetching rejects local IPv6 literal URLs before making requests',async(t)=>{
 t.mock.method(globalThis,'fetch',()=>{throw new Error('Unexpected request');});
 for(const url of ['http://[::1]/','http://[::ffff:127.0.0.1]/','http://[::ffff:7f00:1]/'])await assert.rejects(fetchText(url),/Blocked internal address/);
});
''')
