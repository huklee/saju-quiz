# 사주 퀴즈 (2027 운세 캐릭터 퀴즈)

송년회용 실시간 퀴즈 슬라이드입니다. 팀원들의 사주(생년월일로 계산한 원국과 오행)를 바탕으로 사람마다 디즈니·픽사 캐릭터와 2027년 정미년(丁未年) 운세를 붙이고, "이 사주는 누구일까?"를 휴대폰으로 맞히는 개인전 퀴즈를 진행합니다.

- 프레임워크 없는 정적 웹페이지 + Vercel 함수(Node) + Upstash Redis
- 로컬에서는 의존성 하나(`lunar-javascript`)와 Node 서버 하나로 그대로 돌아갑니다(저장은 메모리).
- 디자인은 Hallmark 스킬의 Atelier 테마(`styles.css`, `tokens.css`, `base.css`)를 따릅니다.

## 화면

| 주소 | 누가 | 하는 일 |
| --- | --- | --- |
| `/` | 진행자 | 퀴즈 슬라이드(덱). 덱 비밀번호로 잠겨 있습니다(`middleware.js`). **H**를 누르면 점수판·참여 QR·채팅 패널이 열립니다. |
| `/play` | 참가자 | 휴대폰으로 이름을 넣고 들어와 보기 1~4번을 고르고 채팅합니다. |
| `/birthday` | 참가자 | 생년월일·양력/음력·태어난 시간(선택)을 넣습니다. 브라우저에서 암호화해서 보냅니다. |
| `/birthday-list` | 진행자 | 진행자 PIN + 암호화 키로 명단을 열고, 사주 프롬프트를 만들고, 결과를 슬라이드에 넣습니다. 프리셋 저장/불러오기도 여기서 합니다. |
| `/character` | 진행자 | 캐릭터 카드 사진을 올리고 위치를 맞춥니다(진행자 PIN). |

## 폴더 구조

```
README.md
run.sh                    로컬 서버 실행 (.host-pin을 HOST_PIN으로 넘김)
server.mjs                로컬 Node 서버: public/ 정적 파일 + /api/* 를 메모리 저장소로
prompts/saju-prompt.md    data.json 형식으로 사주 JSON을 처음부터 만들 때 쓰는 프롬프트
tools/birthday-keys.mjs   생년월일 암호화용 키 쌍 만들기 / 서버에 등록
public/                   Vercel에 그대로 배포되는 폴더
  index.html, app.js      슬라이드
  host.js                 진행자 점수판 패널
  game.js                 이벤트 로그 → 점수 계산 (덱과 휴대폰이 같이 씀)
  play.html, play.js      참가자 화면
  birthday.html           생년월일 입력
  birthday-list.html      명단, 사주 프롬프트·적용, 프리셋
  character.html          캐릭터 사진 관리
  data.json               기본(예시) 데이터: 팀원 A~N 14명
  img/m01~m14.jpg         예시 데이터용 사진 (출처는 아래)
  middleware.js           덱 비밀번호 게이트 (Vercel Routing Middleware)
  deck-secret.example.js  덱 비밀번호 해시 파일 예시
  api/                    Vercel 함수
    _core.js     log.js        참여·답·채점·채팅 이벤트 로그
    _saju.js     saju.js       사주 계산, 프롬프트, 결과 적용, 프리셋
    _birthday.js birthday.js   암호화된 생년월일 저장
    _character.js character.js 캐릭터 사진
    _pin.js                    진행자 PIN 확인 + 틀린 횟수 잠금
```

`_`로 시작하는 파일은 저장소를 주입받는 로직이라 Vercel 함수(Upstash)와 로컬 서버(메모리)가 같은 코드를 씁니다.

## 빠르게 실행하기 (로컬)

Node 20 이상이 필요합니다.

```sh
cd public && npm install && cd ..
echo 0000 > .host-pin       # 진행자 PIN (아무 숫자, git에 안 올라감)
./run.sh                    # http://127.0.0.1:58451  (포트 변경: PORT=3000 ./run.sh)
```

- 로컬 서버는 `middleware.js`를 쓰지 않으므로 덱 비밀번호 없이 열립니다.
- 모든 데이터는 메모리에 있어서 서버를 다시 켜면 사라집니다.
- 생년월일 화면을 쓰려면 먼저 암호화 키를 만들어야 합니다(아래 "생년월일 암호화 키"의 `make`).
- 휴대폰에서 들어오게 하려면 HTTPS 프록시(예: `tailscale serve`)를 앞에 세웁니다.

## Vercel 배포

1. Upstash Redis를 만들고(Vercel Marketplace 연동 또는 직접) 프로젝트 환경변수를 넣습니다.

   | 변수 | 뜻 |
   | --- | --- |
   | `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Upstash REST 주소/토큰 (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` 이름도 됨) |
   | `HOST_PIN` | 진행자 PIN. 점수판, 명단, 사주 적용, 사진 관리에 필요 |

2. 덱 비밀번호 파일을 만듭니다(아래 "덱 비밀번호").
3. 생년월일을 받을 거면 암호화 키를 만듭니다(아래 "생년월일 암호화 키").
4. 배포합니다.

   ```sh
   cd public && npx vercel deploy . --prod --yes
   ```

`vercel.json`은 `cleanUrls`(`/play.html` → `/play`)와 리전(`hnd1`)만 정합니다. 배포 제외 목록은 `.vercelignore`에 있고 `.gitignore`와 따로 관리됩니다. 그래서 git에 올리지 않는 `deck-secret.js`, `birthday-key.json`도 배포에는 들어갑니다.

### 덱 비밀번호

`/`(슬라이드)와 `app.js`, `host.js`는 비밀번호를 넣어야 열립니다. 해시는 저장소에 넣지 않고 `public/deck-secret.js`(git 제외)에서 읽습니다.

```sh
cd public
cp deck-secret.example.js deck-secret.js
node -e 'const c=require("crypto");console.log("CHECK ",c.createHash("sha256").update("ye27-check:"+process.argv[1]).digest("hex"));console.log("COOKIE",c.randomBytes(32).toString("hex"))' '<덱 비밀번호>'
```

나온 두 값을 `deck-secret.js`의 `CHECK`, `COOKIE`에 넣습니다. `COOKIE`는 로그인 쿠키 값 그 자체이므로 공개하면 안 됩니다. 값을 바꾸면 기존 로그인은 모두 풀립니다.

### 생년월일 암호화 키

서버는 생년월일을 평문으로 보지 않습니다.

- `/birthday`에서 브라우저가 `{생년월일, 달력, 시간}`을 공개 키(`public/birthday-key.json`, RSA-OAEP 3072)로 암호화해 보냅니다. 서버(`birthday:people`)에는 이름과 암호문만 남고, 같은 이름은 새 내용으로 바뀝니다.
- 개인 키는 패스프레이즈로 감싸서(PBKDF2 60만 회 + AES-GCM) 서버(`birthday:privkey`)에 둡니다. `/birthday-list`에서 패스프레이즈를 넣으면 브라우저 안에서만 풀립니다.

```sh
BIRTHDAY_PASS='<패스프레이즈>' node tools/birthday-keys.mjs make
#  → public/birthday-key.json (공개 키), .birthday-wrapped.json (감싼 개인 키 백업)  둘 다 git 제외
cd public && npx vercel deploy . --prod --yes && cd ..
node tools/birthday-keys.mjs register https://<배포 주소> .host-pin
```

서버에 키가 이미 있으면 덮어쓰지 않습니다. 키를 바꾸려면 Upstash에서 `birthday:privkey`를 먼저 지우세요. 패스프레이즈를 잃어버리면 이미 받은 생년월일은 열 수 없습니다.

## 진행 순서

1. **생년월일 받기**: 팀원들에게 `/birthday` 주소를 보냅니다. 날짜 범위 제한은 없습니다.
2. **명단 열기**: `/birthday-list`에서 진행자 PIN → 암호화 키를 넣습니다.
3. **사람 고르기**: "생년월일 일괄 복사"에서 이번에 넣을 사람만 체크합니다(기본은 전체, 최소 4명). 체크한 사람만 명단 복사, 프롬프트, 템플릿, 슬라이드 적용에 들어갑니다.
4. **사주 프롬프트**: "사주 프롬프트 복사"를 눌러 Claude에 붙여 넣습니다. 프롬프트에는 서버가 `lunar-javascript`로 계산한 원국(기둥)·일간·오행 개수와 채울 JSON 템플릿이 들어 있고, 생년월일 자체는 들어가지 않습니다.
5. **결과 넣기**: 받은 JSON을 "사주 결과 넣기"에 붙여 넣고 "슬라이드에 적용"을 두 번 누릅니다. `<...>` 빈칸이 남아 있으면 적용되지 않습니다. 결과는 `saju:data`에 저장되고, 슬라이드가 `data.json` 대신 그 멤버·문제·조합을 씁니다.
6. **다듬기** (선택)
   - 사람별 운세 바꾸기: 한 사람의 캐릭터·성향·운세만 바꿉니다. 이름·오행·사진·퀴즈는 그대로입니다.
   - 팀 오행 합계 해석: 팀 오행 합계 슬라이드 문구를 따로 받아 넣습니다.
   - 사주 퀴즈만 다시 뽑기: 내용은 두고 문제 순서와 보기만 새로 뽑습니다.
   - 예시 데이터로 되돌리기: `saju:data`를 지우고 `data.json`으로 돌아갑니다.
7. **프리셋**: "사주 프리셋"에서 지금 슬라이드에 들어간 결과 전체(운세, 퀴즈, 조합, 팀 해석)를 이름 붙여 저장합니다(최대 20개). 목록에서 고르면 사람별 캐릭터·칭호·센 오행·키워드, 퀴즈 순서, 조합을 미리 보고, "슬라이드에 불러오기"(두 번 누름)로 그대로 되돌립니다. 이 부분은 진행자 PIN만 있으면 됩니다.
8. **사진**: `/character`에서 캐릭터별 사진을 올립니다. 사진은 팀원 자리가 아니라 캐릭터 이름별(`char:img:<캐릭터>`)로 저장되므로 사주를 새로 넣어도 남습니다.
9. **당일 진행**
   - 덱(`/`)을 열고 **H**로 점수판을 엽니다(처음 한 번 진행자 PIN).
   - 팀원은 QR을 찍어 `/play`로 들어옵니다.
   - 슬라이드를 넘기기만 하면 됩니다. 문제 슬라이드에 가면 휴대폰에 문제가 열리고, 정답 슬라이드에 가면 채점됩니다.
   - 리허설 뒤에는 점수판의 "점수 초기화"(두 번)로 참여자·점수·답·채팅을 지웁니다.
   - 끝나면 "연결 끊기"(두 번)로 열린 화면들이 확인을 멈추게 해 Upstash 사용량을 0으로 만듭니다. "다시 연결"로 이어서 쓸 수 있습니다.

슬라이드 순서: 타이틀 → 규칙 → 연습 문제 → 테마별 본 게임 9문제 → 캐릭터 갤러리 → 오행 분류 → 팀 오행 합계 → 운수 1·2·3등 → 베스트 궁합 조합 → 최종 순위 → 엔딩.

## 점수 규칙

- 정답이면 빠를수록 500~1,000점(20초에 걸쳐 줄어듦)
- 연속 정답 보너스 +100점씩, 최대 +500점
- 오답·무응답은 0점이고 연속이 끊깁니다
- 연습 문제는 점수 없음, 본 게임 9문제 누계로 순위

모든 기록(참여, 문제 열기, 답, 정답 공개, 채팅, 초기화)은 이벤트 로그 하나에 한 줄씩 쌓이고, 각 화면이 1초마다 새 줄만 받아 점수를 직접 계산합니다(`game.js`). 서버는 로그를 저장할 뿐 점수를 들고 있지 않습니다.

## 데이터 형식 (`public/data.json`)

사주를 적용하지 않으면 이 파일이 그대로 쓰입니다. 지금은 예시 데이터(팀원 A~N)입니다.

- `event`: 제목, 부제, 날짜, 규칙 문구. 실제 데이터를 넣었으면 `sample`을 `false`로 바꿔 예시 안내를 숨깁니다.
- `members[]`: `id`, `name`, `theme`(breakthrough / strategy / chemistry / intuition), `character`, `title`, `keywords` 3개, `reason`, `elements`(목·화·토·금·수 개수), `nature`(타고난 성향), `clue`(회사 생활 힌트), `y2027`(운세, 행운 항목, 조심할 것 등), `image`, `imageAlt`, `credit`
- `quiz`: `practice`(연습 문제 멤버 id), `main`(본 게임 9개), `choices`(문제별 보기 4개, 순서가 곧 1~4번)
- `combos[]`: 베스트 궁합 조합. `members`는 2~3명, 가장 센 오행이 상생하는 순서로
- `themes`, `elementInfo`, `year`, `ending`: 슬라이드 문구

## Upstash 키

| 키 | 내용 |
| --- | --- |
| `quiz:log` | 참여·답·채팅 이벤트 로그 |
| `pin:fails` | PIN 실패 카운터. 15분 안에 10번 틀리면 15분 동안 모든 PIN 확인 차단 |
| `birthday:people` | 이름 + 암호화된 생년월일 |
| `birthday:privkey` | 패스프레이즈로 감싼 개인 키 |
| `saju:data` | 지금 슬라이드에 적용된 사주 결과 |
| `saju:presets` | 저장한 프리셋 (해시: 이름 → 결과) |
| `char:img:<캐릭터>` | 캐릭터 사진 JPEG |

## 보안과 개인정보

- 생년월일은 브라우저에서 암호화되고, 서버와 Upstash에는 암호문만 있습니다. 사주를 계산할 때 진행자 브라우저가 연 값을 한 번 보내지만 저장하지 않습니다.
- 진행자 기능은 모두 `HOST_PIN`이 필요하고, 많이 틀리면 잠깁니다.
- 적용된 사주 결과(`GET /api/saju`)는 슬라이드가 읽어야 하므로 PIN 없이 읽힙니다. 이름·캐릭터·오행 개수가 들어 있으므로, 프롬프트에서 결과에 생년월일·나이·띠를 쓰지 못하게 막고 있습니다.
- 다음 파일은 git에 올리지 않습니다(`.gitignore`).

  | 파일 | 이유 |
  | --- | --- |
  | `.host-pin` | 진행자 PIN |
  | `.birthday-wrapped.json` | 감싼 개인 키 백업 |
  | `public/deck-secret.js` | 덱 비밀번호 해시와 로그인 쿠키 값 |
  | `public/birthday-key.json` | 배포마다 다른 공개 키 (`tools/birthday-keys.mjs make`로 생성) |
  | `.vercel/`, `.env*` | Vercel 프로젝트 연결 정보, 환경변수 |
  | `.hallmark/` | 디자인 작업 기록 |

## 사진 출처

`public/img/m01~m14.jpg`는 예시 데이터용 위키미디어 공용 사진입니다. 작가, 라이선스(CC0, Public domain, CC BY 2.0, CC BY-SA 2.0/3.0/4.0), 원본 페이지는 `data.json`의 각 멤버 `credit`에 있고, 슬라이드 카드에도 작가와 라이선스가 표시됩니다.

캐릭터 이름(디즈니·픽사)은 퀴즈 문구로만 쓰고, 캐릭터 그림은 저장소에 넣지 않습니다.
