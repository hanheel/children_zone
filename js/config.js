// 그루터기 클릭 시 열 주소
export const LINKS = {
  music: { url: 'https://open.spotify.com/intl-ko/artist/2OdJuXkMIuC9orz4OrulDD', label: 'Spotify' },
  video: { url: 'https://www.youtube.com/@childrenzone_cso', label: 'YouTube' },
  photo: { url: 'https://www.instagram.com/childrenzone_cso/', label: 'Instagram' },
};

// 지붕 위 해바라기 인형을 눌렀을 때 뜨는 말풍선 문구
export const NOTICE = '12/21 정오 인형 발매';

export const SKY = { day: 0xa9dcf5, night: 0x07070c };

// 캐릭터 말풍선에 뜨는 음악 서비스. 아이콘은 각 서비스가 정한 색과 모양 그대로 쓴다(app: 앱 아이콘 형태의 이미지)
export const MUSIC = [
  { label: '유튜브', icon: 'img/icons/youtube.svg', url: 'https://www.youtube.com/@childrenzone_cso' },
  { label: '스포티파이', icon: 'img/icons/spotify.svg', url: 'https://open.spotify.com/intl-ko/artist/2OdJuXkMIuC9orz4OrulDD' },
  { label: '멜론', icon: 'img/icons/melon.png', app: true, url: 'https://www.melon.com/artist/timeline.htm?artistId=5199956' },
  { label: '유튜브 뮤직', icon: 'img/icons/youtubemusic.svg', url: 'https://music.youtube.com/channel/UClHNh_VGkKOMSz-wAtlKTNw' },
  { label: '애플 뮤직', icon: 'img/icons/applemusic.svg', url: 'https://music.apple.com/kr/artist/어린이보호구역/6815109647' },
  { label: '벅스', icon: 'img/icons/bugs.png', app: true, url: 'https://music.bugs.co.kr/artist/20268309' },
  { label: '플로', icon: 'img/icons/flo.jpg', app: true, url: 'https://www.music-flo.com/detail/artist/414750393/track?sortType=POPULARITY&roleType=ALL' },
];
