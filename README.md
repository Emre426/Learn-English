# Quillstep

Öğrenme uygulamaları için küçük, bağımsız TypeScript modülleri: XP ve seviye, başarımlar, günlük seri, sınav tarihine göre kendini düzelten günlük hedef, boş zamanlara çalışma bloğu yerleştirme, model çıktısı soruları doğrulama ve gerçek etkin çalışma süresi sayacı.
Çalışma zamanı bağımlılığı yoktur (Node.js 22.12+). Çerçeve, veritabanı ve ağ gerektirmez.

Fikirler ve çekirdek mantık, yazarın Mart-Nisan 2026'da geliştirdiği bir İngilizce sınav hazırlık uygulamasından gelir. Bu bağımsız sürüm, tüm testleri ve bazı yeni modüller (`parse-questions`, `active-timer`, `study-blocks` yeniden yazımı, `newlyUnlocked`) Kasım 2026'da, 1 Aralık 2026'dan önce hazırlandı. Uygulamanın kendisi (arayüz, soru bankaları, kelime listeleri, sunucu ve hesap yapısı) bu depoda yoktur.

## Modüller

| Modül | Ne yapar |
|---|---|
| `src/progress/levels.ts` | Toplam XP'den seviye, sonraki seviyeye ilerleme yüzdesi. Seviye tablosu değiştirilebilir. |
| `src/progress/xp.ts` | Eylem başına XP: "taban + başarı yüzdesi", sabit ödül veya skor. Kurallar veriyle tanımlanır. |
| `src/progress/achievements.ts` | Başarım tanımları, kilitli/açık ayrımı ve iki durum arasında yeni açılanlar. |
| `src/progress/streak.ts` | Gün anahtarı (saat dilimine göre) ile seri hesabı. Gece yarısı sınırı doğru çalışır. |
| `src/planning/daily-target.ts` | Kalan öğeleri sınava kalan günlere böler. Bir gün aksatılırsa ertesi günün hedefi yükselir. Sınav öncesi tampon gün ve üst sınır desteklenir. |
| `src/planning/study-blocks.ts` | Günlük hedefi en çok 40 dakikalık bloklara böler ve takvimdeki boş aralıklara yerleştirir. |
| `src/quiz/shuffle.ts` | Fisher-Yates karıştırma, şıkları karıştırıp doğru cevabı yeniden işaretleme. Rastgelelik dışarıdan verilebilir. |
| `src/quiz/parse-questions.ts` | Modelin ürettiği çoktan seçmeli soru JSON'unu doğrular. Geçersiz soruyu tahmin etmeden eler ve nedenini bildirir. Cevap harfi dağılımı kontrolü. |
| `src/time/active-timer.ts` | Sekme gizliyken ve boştayken saymayan çalışma süresi sayacı. Zamanlayıcı kullanmaz, saat dışarıdan verilir. |

## Hızlı başlangıç

```bash
npm ci
npm run typecheck
npm test
npm run example        # ağ ve anahtar gerektirmez
```

```ts
import { dailyTarget, getLevelInfo, advanceStreak } from "./src/index.js";

// examDate için "YYYY-MM-DD" metni verin; `now` verilmezse bugün kullanılır
const target = dailyTarget({ total: 3000, done: 800, examDate: "2027-09-01", bufferDays: 15, maxPerDay: 50 });
const level = getLevelInfo(1390);
const streak = advanceStreak({ streak: 4, lastDay: "2026-03-10" }, new Date(), "Europe/Istanbul");
```

## Testler

`npm test` ile 6 dosyada 75 test koşar. GitHub Actions, `main`'e her push'ta ve her pull request'te Node 22 ve 24'te, UTC, America/Los_Angeles ve Pacific/Kiritimati saat dilimlerinde typecheck, test ve örneği çalıştırır.

## Bilinen sınırlamalar

- `hourWindow` ve `dailyTarget` takvim günü için makinenin yerel saatini kullanır. Sunucuda farklı bir dilimde çalıştırılacaksa gün sınırını kendiniz hesaplayıp verin. `examDate` için `"YYYY-MM-DD"` metni verin: `new Date("2026-06-11")` UTC gece yarısıdır ve Amerika dilimlerinde bir önceki güne düşer.
- `dailyTarget`, tamponun başlamasına son günlerde hedefi yükseltir (tamponun hemen öncesindeki gün hedef tüm birikimdir), tampona girince düşürür. Ulaşılamaz tempoyu görmek için `maxPerDay` ve `capped` kullanın.
- Geçersiz sayı veya tarih girdisi `NaN` döndürmez, `RangeError` fırlatır.
- `placeChunks` açgözlü ilk-sığan yerleştirmedir; en iyi yerleşimi aramaz.
- `parseQuestionSet` JSON'u en dıştaki `{ ... }` aralığıyla ayıklar (öncesinde süslü parantezli metin varsa veya iki nesne art arda gelirse geçersiz sayar), en çok 1 milyon karakter kabul eder ve yalnızca biçimi doğrular. Sorunun doğru olup olmadığını, cevabın gerçekten doğru şık olup olmadığını denetlemez.
- `createActiveTimer` boşta kalan bir oturumun en fazla bir boşta süresini (varsayılan 5 dakika) sayar.
- Varsayılan seviye adları, başarım metinleri ve XP değerleri örnektir. Kendi ürününüze göre değiştirin.

## Yapay zekâ yardımı

Kaynak uygulama ve bu kütüphane yapay zekâ kodlama araçlarıyla (Claude) geliştirilmiştir; kod yazar tarafından yönlendirildi ve gözden geçirildi.

## Lisans

Tüm hakları saklıdır. Ayrıntı için `LICENSE`.
