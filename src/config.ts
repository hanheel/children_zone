import type { Show } from './types.js';

// 그루터기 클릭 시 열 주소
export const LINKS = {
  video: { url: 'https://www.youtube.com/@childrenzone_cso', label: 'YouTube' },
  photo: { url: 'https://www.instagram.com/childrenzone_cso/', label: 'Instagram' },
};

// 공연 일정을 적어 둔 구글 스프레드시트('링크가 있는 모든 사용자 보기'로 공유). 시트를 고치면 배포 없이 반영된다
// 열: 날짜 | 시간 | 제목 | 장소 | 예매링크 | 굿즈링크. 양식은 docs/shows-template.csv 참고
export const SHEET_ID = '1PO8WaGbrrHxZNHekv3xzkwy0vbQv9dEwz3fQretfyhQ';
export const SHEET_CSV_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=0`;

// 시트를 한 번도 읽지 못했을 때만 쓰는 값. 평소에는 시트 내용이 이 값을 대신한다
export const SHOWS: Show[] = [];

// 방명록 저장소: 구글 시트에 붙인 Apps Script 웹 앱 주소(apps-script/Code.gs). 비어 있으면 이 브라우저에만 저장한다
export const GUESTBOOK_URL = 'https://script.google.com/macros/s/AKfycbx2DhZzTD3506tBqsfXvn33manNnFMu9hw17z9cG2SyCpTl6D5TUZQ2XH5N0-qDdEDsTA/exec';
// 꽃밭에 꽃이 몇 송이 들어가면 가득 찬 것으로 보고 나무로 옮기는지. 꽃밭 자리 수(garden.ts)와 Apps Script 의 CAPACITY 와 같아야 한다
export const GARDEN_CAPACITY = 75;

// 지붕 위 해바라기 인형을 눌렀을 때 뜨는 말풍선 문구
export const NOTICE = '12/21 정오 인형 발매';

export const SKY = { day: 0xa9dcf5, night: 0x07070c };

// 캐릭터 말풍선에 뜨는 음악 서비스. 아이콘은 각 서비스가 정한 색과 모양 그대로 쓴다(app: 앱 아이콘 형태의 이미지)
export interface MusicLink { label: string; icon: string; url: string; app?: boolean }

export const MUSIC: MusicLink[] = [
  { label: '유튜브', icon: 'img/icons/youtube.svg', url: 'https://www.youtube.com/@childrenzone_cso' },
  { label: '스포티파이', icon: 'img/icons/spotify.svg', url: 'https://open.spotify.com/intl-ko/artist/2OdJuXkMIuC9orz4OrulDD' },
  { label: '멜론', icon: 'img/icons/melon.png', app: true, url: 'https://www.melon.com/artist/timeline.htm?artistId=5199956' },
  { label: '유튜브 뮤직', icon: 'img/icons/youtubemusic.svg', url: 'https://music.youtube.com/channel/UClHNh_VGkKOMSz-wAtlKTNw' },
  { label: '애플 뮤직', icon: 'img/icons/applemusic.svg', url: 'https://music.apple.com/kr/artist/어린이보호구역/6815109647' },
  { label: '벅스', icon: 'img/icons/bugs.png', app: true, url: 'https://music.bugs.co.kr/artist/20268309' },
  { label: '플로', icon: 'img/icons/flo.jpg', app: true, url: 'https://www.music-flo.com/detail/artist/414750393/track?sortType=POPULARITY&roleType=ALL' },
];
