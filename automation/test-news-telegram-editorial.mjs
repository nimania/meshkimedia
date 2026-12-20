import { copyFile, mkdir, mkdtemp, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";

const root = await mkdtemp(join(tmpdir(), "meshki-telegram-fixture-"));
try {
  const scriptDir = join(root, "automation"), data = join(root, "github-pages", "data");
  await mkdir(scriptDir, { recursive: true }); await mkdir(data, { recursive: true });
  for (const file of ["news-telegram.mjs", "news-policy.mjs"])
    await copyFile(new URL(file, import.meta.url), join(scriptDir, file));
  const source = "https://example.com/episode?a=1&b=2";
  const formatted = {
    id:"editorial-new", published:"2026-12-20T08:00:00Z", kind:"media",
    titleFa:"عنوان وب", summaryFa:"چکیده وب.", bodyFa:["متن اصلی."],
    telegramTitleFa:"آزرا پیش از رفتن از مصطفا حلالیت خواست",
    telegramSummaryFa:"در قسمت ۴۶، آزرا پیش از ترک استانبول برای آخرین بار مصطفا را دید.",
    entities:{series:["guller"]}, url:source, sources:[{url:source,name:"کانال د"}],
  };
  const old = {
    ...formatted, id:"editorial-legacy", kind:"rumor", titleFa:"گزارش تأییدنشده",
    summaryFa:"گزارش تأییدنشده", bodyFa:["اصل خبر هنوز تأیید نشده است."],
    telegramTitleFa:undefined, telegramSummaryFa:undefined, url:"https://example.com/other", sources:[],
  };
  const long = {
    ...formatted, id:"editorial-long", kind:"official", telegramTitleFa:"ده میلیون لیر برای قهرمان",
    telegramSummaryFa:"& جملهٔ بلند ".repeat(120), sources:[{url:source,name:"تی‌وی۸"}],
  };
  const start = JSON.stringify({posted:["already-live"]});
  await Promise.all(Object.entries({
    "series.json":{guller:{titleFa:"گل‌ها و گناهان"}}, "people.json":{},
    "news.json":{items:[formatted, old, long, {...formatted,id:"already-live"}]}, "telegram-posted.json":JSON.parse(start),
  }).map(([n,o])=>writeFile(join(data,n),JSON.stringify(o))));
  const res = spawnSync(process.execPath,[join(scriptDir,"news-telegram.mjs"),"--dry-run"],{
    encoding:"utf8", env:{...process.env, TELEGRAM_BOT_TOKEN:"", TELEGRAM_CHAT:""},
  });
  assert.equal(res.status,0,res.stderr);
  assert.match(res.stdout,/<b>آزرا پیش از رفتن از مصطفا حلالیت خواست<\/b>/);
  assert.doesNotMatch(res.stdout,/چکیده وب|عنوان وب|ادامه در مشکی مدیا|already-live/);
  assert.match(res.stdout,/شایعه \/ تأییدنشده/);
  assert.match(res.stdout,/اصل خبر هنوز تأیید نشده است/);
  assert.match(res.stdout,/href="https:\/\/example.com\/episode\?a=1&amp;b=2"/);
  assert.match(res.stdout,/href="https:\/\/t.me\/themeshkimedia"/);
  const c = res.stdout.split("\n(photo:")[2]; assert.ok(c && c.length < 1050);
  assert.equal(await readFile(join(data,"telegram-posted.json"),"utf8"),start);
  console.log("Telegram editorial dry-run passed: new copy, legacy fallback, rumor label, safe source, CTA, caption length, no sends or writes.");
} finally {
  await rm(root,{recursive:true,force:true});
}
