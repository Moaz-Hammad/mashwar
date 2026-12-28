# مشوار (Mashwar) — تطبيق رحلات زي أوبر

تطبيق رحلات كامل: الراكب يحدد مكانه ووجهته على الخريطة، يشوف الأجرة المتوقعة، يطلب رحلة،
والسواق يشوف الطلبات القريبة ويقبلها، والاتنين بيتابعوا بعض لحظيًا على الخريطة.

الستاك: **Java 21 + Spring Boot 3 + PostgreSQL** للباك اند، **React 18 + Vite** للواجهة،
**OpenStreetMap + Leaflet** للخريطة (مجاني بالكامل، من غير أي API key)، و**OSRM** لخط السير على الطرق.

## لقطات من التطبيق

| وضع الراكب — تحديد المشوار | متابعة السواق لحظيًا |
| --- | --- |
| ![تحديد المشوار](docs/screenshots/rider-quote.png) | ![متابعة السواق](docs/screenshots/rider-live.png) |

| وضع السواق — الطلبات القريبة | تقييم الرحلة |
| --- | --- |
| ![طلبات السواق](docs/screenshots/driver-requests.png) | ![تقييم الرحلة](docs/screenshots/rider-completed.png) |

## إيه اللي شغال دلوقتي (الـ MVP)

- **وضع راكب:** اسم، تحديد مكان الانطلاق والوجهة (دوس على الخريطة أو ابحث باسم المكان)،
  تقدير المسافة والوقت والأجرة، طلب الرحلة، إلغاء الرحلة.
- **وضع سواق:** تسجيل الاسم والعربية، تشغيل/إيقاف الشغل، قائمة الطلبات القريبة مرتبة بالأقرب،
  قبول الطلب، بدء الرحلة وإنهاؤها، ومحاكاة حركة العربية على الطريق.
- **تتبع لحظي:** أي تغيير في الرحلة بيوصل للشاشتين فورًا عبر Server-Sent Events،
  ومكان السواق بيتحدّث على خريطة الراكب وهو ماشي.
- **حالة الرحلة:** مطلوبة ← السواق جاي ← جارية ← خلصت (أو اتلغت).
- **تاريخ الرحلات والتقييم:** كل رحلة بتتسجل بتاريخها وأجرتها، والراكب بيقيّم من 1 لـ 5 نجوم.
- **حساب الأجرة في السيرفر:** 10 ج.م أساسي + 5 ج.م/كم + 1.5 ج.م/دقيقة، بحد أدنى 20 ج.م،
  والمسافة بتتحسب من إحداثيات الطرفين مع معامل 1.35 للطرق.

## التشغيل على ويندوز

### 1) المتطلبات

| البرنامج | النسخة |
| --- | --- |
| JDK | 21 ([Temurin](https://adoptium.net/)) |
| Node.js | 20 أو أحدث |
| PostgreSQL | 16 ([الموقع الرسمي](https://www.postgresql.org/download/windows/)) — أو Docker |

Maven مش محتاج تنزّله، المشروع فيه `mvnw.cmd`.

### 2) قاعدة البيانات

في pgAdmin أو `psql`:

```sql
CREATE DATABASE mashwar;
```

الجداول بتتعمل لوحدها أول تشغيل (Hibernate `ddl-auto=update`).

لو عندك Docker، بدل التسطيب:

```powershell
docker compose up -d
```

### 3) الباك اند

```powershell
cd backend
.\mvnw.cmd spring-boot:run
```

الباك اند بيشتغل على `http://localhost:8090`.
لو بيانات قاعدة البيانات عندك مختلفة، عدّلها في `backend/src/main/resources/application.properties`
أو مرّرها كمتغيرات بيئة:

```powershell
$env:DB_NAME="mashwar"; $env:DB_USER="postgres"; $env:DB_PASSWORD="postgres"
```

**أسرع طريقة للتجربة من غير PostgreSQL:** بروفايل `dev` بيشتغل على H2 في وضع توافق PostgreSQL
وبيحط بيانات تجريبية (٣ سواقين ورحلتين مفتوحتين) عشان تشوف الشاشات مليانة:

```powershell
cd backend
.\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=dev"
```

### 4) الواجهة

```powershell
cd frontend
npm install
npm run dev
```

افتح `http://localhost:5173` في المتصفح. الواجهة معمولة موبايل-فرست، فتفتحها من الموبايل
على نفس الشبكة كمان (شغّل `npm run dev -- --host`).

عشان تجرب الوضعين في نفس الوقت: افتح تاب **راكب** في نافذة، وتاب **سواق** في نافذة تانية
(أو من الموبايل واللاب)، واطلب رحلة من الراكب واقبلها من السواق — هتشوف الاتنين بيتحركوا مع بعض.

### بناء نسخة الإنتاج

```powershell
cd frontend
npm run build          # الناتج في frontend/dist
cd ..\backend
.\mvnw.cmd -DskipTests package   # الناتج: backend/target/mashwar-api-0.1.0.jar
```

## النسخة المستضافة (شغالة على لينك عام)

نسخة شغالة على Cloudflare من غير أي تثبيت: **https://mashwar-api.hammadmoaz3.workers.dev**

- الـ Worker بيخدم الفرونت (static assets) والـ API مع بعض على نفس الـ origin.
- البيانات في قاعدة **Cloudflare D1** (SQLite) بنفس الجداول: `rides` و `drivers`.
- نفس الـ endpoints ومنطق الأجرة والحالات زي نسخة Spring Boot.
- التحديث اللحظي بيتم بـ polling كل ثانيتين (بدل SSE) عشان يشتغل على Workers.

الكود في فولدر `worker/`:

```
worker/
├─ src/index.js     الـ API كامل (رحلات، سواقين، أجرة، Nominatim، OSRM)
├─ schema.sql       جداول D1
└─ wrangler.toml    إعداد النشر + ربط D1 + static assets
```

النشر (بعد `wrangler login` أو `CLOUDFLARE_API_TOKEN`):

```bash
cd worker
npm install
npx wrangler d1 execute mashwar --remote --file=schema.sql
npx wrangler deploy
```

## هيكل المشروع

```
mashwar/
├─ backend/                     Spring Boot API
│  └─ src/main/java/com/mashwar/
│     ├─ domain/                Ride, Driver, RideStatus (JPA entities)
│     ├─ repo/                  Spring Data repositories
│     ├─ service/               RideService, DriverService, FareService, GeoService, RideStream
│     ├─ web/                   REST controllers + SSE stream
│     └─ config/                CORS + demo data (dev profile)
├─ frontend/                    React + Vite
│  └─ src/
│     ├─ App.jsx                التابات + اتصال SSE واحد للتطبيق كله
│     ├─ RiderMode.jsx          وضع الراكب
│     ├─ DriverMode.jsx         وضع السواق
│     ├─ History.jsx            تاريخ الرحلات
│     ├─ MapView.jsx            خريطة Leaflet (OSM) والماركرز وخط السير
│     └─ api.js                 كل نداءات الـ API في مكان واحد
├─ docs/screenshots/            لقطات الشاشة
└─ docker-compose.yml           PostgreSQL في Docker (اختياري)
```

## الـ API

| الميثود | المسار | الوظيفة |
| --- | --- | --- |
| GET | `/api/fare?pickupLat=&pickupLng=&dropLat=&dropLng=` | تقدير المسافة والوقت والأجرة |
| GET | `/api/geo/route?fromLat=&fromLng=&toLat=&toLng=` | خط السير على الطرق (OSRM) |
| GET | `/api/geo/search?q=` | بحث عن مكان (Nominatim) |
| GET | `/api/geo/reverse?lat=&lng=` | اسم المكان من الإحداثيات |
| POST | `/api/rides` | طلب رحلة جديدة |
| GET | `/api/rides/open` | الطلبات المفتوحة (شاشة السواق) |
| GET | `/api/rides/{id}` | تفاصيل رحلة |
| GET | `/api/rides/history?role=RIDER\|DRIVER&name=` | تاريخ الرحلات |
| POST | `/api/rides/{id}/accept` | السواق يقبل الطلب |
| POST | `/api/rides/{id}/start` | بدء الرحلة |
| POST | `/api/rides/{id}/complete` | إنهاء الرحلة |
| POST | `/api/rides/{id}/cancel` | إلغاء الرحلة |
| POST | `/api/rides/{id}/rating` | تقييم الرحلة |
| POST | `/api/drivers` | تسجيل سواق (بالاسم) |
| PATCH | `/api/drivers/{id}/location` | تحديث مكان السواق وحالته |
| GET | `/api/drivers/nearby?lat=&lng=` | أقرب السواقين الأونلاين |
| GET | `/api/stream` | بث لحظي (SSE) لكل تغييرات الرحلات |

## الخطوة الجاية

- حسابات وتسجيل دخول (Spring Security + JWT) بدل الاسم.
- لوحة إدارة لمتابعة الرحلات والسواقين.
- دفع تجريبي (بدون أي فلوس حقيقية).
- حساب الأجرة على مسافة الطريق الحقيقية بدل التقدير.
- إشعارات Push، وتقييم للسواق كمان.

> ملاحظة: مفيش أي دفع حقيقي ولا حسابات مدفوعة في المشروع. كل الخدمات المستخدمة مجانية
> (OpenStreetMap, Nominatim, OSRM).
