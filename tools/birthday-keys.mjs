#!/usr/bin/env node
// One-time setup for the encrypted birthday list.
//   BIRTHDAY_PASS=... node tools/birthday-keys.mjs make            new key pair: public/birthday-key.json
//                                                                   + .birthday-wrapped.json (private key, wrapped with the passphrase)
//   node tools/birthday-keys.mjs register <site> <pin-file>         send the wrapped key, then seal any plain (old) entries
// The passphrase never leaves this machine; the server only holds the wrapped key.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { generateKeyPairSync, pbkdf2Sync, randomBytes, createCipheriv, publicEncrypt, createPublicKey, constants } from "node:crypto";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = path.join(ROOT, "public", "birthday-key.json");
const WRAPPED = path.join(ROOT, ".birthday-wrapped.json");
const ITER = 600000;
const [cmd, site, pinFile] = process.argv.slice(2);

if (cmd === "make") {
  const pass = process.env.BIRTHDAY_PASS;
  if (!pass) throw new Error("BIRTHDAY_PASS가 필요합니다.");
  const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 3072 });
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const aes = pbkdf2Sync(pass, salt, ITER, 32, "sha256");
  const c = createCipheriv("aes-256-gcm", aes, iv);
  const data = Buffer.concat([c.update(privateKey.export({ type: "pkcs8", format: "der" })), c.final(), c.getAuthTag()]); // WebCrypto wants the tag appended
  fs.writeFileSync(PUBLIC, JSON.stringify({ alg: "RSA-OAEP-3072-SHA256", spki: publicKey.export({ type: "spki", format: "der" }).toString("base64") }) + "\n");
  fs.writeFileSync(WRAPPED, JSON.stringify({ salt: salt.toString("base64"), iv: iv.toString("base64"), data: data.toString("base64"), iter: ITER }) + "\n", { mode: 0o600 });
  console.log("키 쌍을 만들었습니다. 공개 키: public/birthday-key.json, 감싼 개인 키: .birthday-wrapped.json");
} else if (cmd === "register") {
  const pin = fs.readFileSync(pinFile, "utf8").trim();
  const api = `${site.replace(/\/$/, "")}/api/birthday`;
  const r = await fetch(api, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pin, setKey: JSON.parse(fs.readFileSync(WRAPPED, "utf8")) }) });
  console.log(r.ok ? "감싼 개인 키를 서버에 등록했습니다." : r.status === 409 ? "서버에 이미 키가 있습니다. 그대로 둡니다." : `키 등록 실패: HTTP ${r.status}`);
  const pub = createPublicKey({ key: Buffer.from(JSON.parse(fs.readFileSync(PUBLIC, "utf8")).spki, "base64"), format: "der", type: "spki" });
  const { people } = await (await fetch(api, { headers: { "x-host-pin": pin } })).json();
  let sealed = 0;
  for (const p of people.filter((p) => p.birth)) {
    const box = publicEncrypt({ key: pub, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" }, Buffer.from(JSON.stringify({ b: p.birth, c: p.calendar, h: p.time ?? null })));
    const w = await fetch(api, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: p.name, box: box.toString("base64") }) });
    if (w.ok) sealed++;
  }
  const after = (await (await fetch(api, { headers: { "x-host-pin": pin } })).json()).people;
  console.log(`예전 평문 항목 ${sealed}건을 암호화했습니다. 남은 평문: ${after.filter((p) => p.birth).length}건, 전체 ${after.length}명.`);
} else console.log("사용법: make | register <site> <pin-file>");
