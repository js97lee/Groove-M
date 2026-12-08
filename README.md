# Groove-M

Groove 매거진의 이슈 아카이브, 서울약과 소리 산책, 데일리 팟캐스트를 담은 정적 웹사이트입니다. [운영 사이트 열기](https://js97lee.github.io/Groove-M/)

| 경로 | 화면 |
| --- | --- |
| `/` | 세 이슈를 좌우로 넘기는 매거진 |
| `/yakgwa/` | 서울약과 패키지 인식, 플레이리스트와 뉴스 |
| `/yakgwa/xr/` | 다섯 색으로 만나는 서울 명소, 음악과 3D 캐릭터 |
| `/podcast/` | XR 글래스 사용자를 위한 IT 팟캐스트 |

## 로컬 실행

저장소 루트에서 아래 명령을 실행한 뒤 브라우저에서 로컬 사이트를 엽니다. [로컬 사이트 열기](http://localhost:8000/)

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

## 배포

`main`에 푸시하면 GitHub Actions가 `dist/`를 GitHub Pages에 배포합니다.

캐릭터 GLB 파일은 `dist/yakgwa/friends/`에 있습니다. 서울특별시가 제공한 해치와 소울프렌즈 일러스트를 바탕으로 Groove 목업용 모델을 제작했습니다. [서울시 캐릭터 원본](https://www.seoul.go.kr/seoul/symbol.do)
## Groove Daily

- `/podcast/`: Groove Daily 소개 랜딩. Figma의 다크 에디토리얼 화면을 바탕으로 구성했습니다.
- `/podcast/listen/`: 기존 오디오 플레이어와 최근 회차, 쇼 노트.
- 첫 화면의 재생 카드는 최신 공개 회차를 불러오고, 연결에 실패하면 저장된 `catalog.json`을 사용합니다.
- 리포트 버튼은 현재 회차의 기사 제목·출처를 텍스트 파일로 저장합니다. 에이전트 버튼은 같은 내용을 질문 프롬프트로 복사합니다. 개인화 분석과 직접 전송을 위한 서버 연동은 아직 없습니다.
