# Groove-M

Groove 매거진의 이슈 아카이브, 서울약과 소리 산책, 데일리 팟캐스트를 담은 정적 웹사이트입니다. [운영 사이트 열기](https://js97lee.github.io/Groove-M/)

| 경로 | 화면 |
| --- | --- |
| `/` | 세 이슈를 세로로 스크롤하며 읽는 매거진 |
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
