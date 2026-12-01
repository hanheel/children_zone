// 그루터기 클릭 시 열 주소
export const LINKS = {
  music: { url: 'https://open.spotify.com/intl-ko/artist/2OdJuXkMIuC9orz4OrulDD', label: 'Spotify' },
  video: { url: 'https://www.youtube.com/@childrenzone_cso', label: 'YouTube' },
  photo: { url: 'https://www.instagram.com/childrenzone_cso/', label: 'Instagram' },
};

export const SKY = { day: 0xa9dcf5, night: 0x07070c };

// 캐릭터 말풍선에 뜨는 음악 서비스. color가 있으면 단색 SVG를 그 색 원 위에 흰색으로, 없으면 이미지를 그대로 쓴다
export const MUSIC = [
  { label: '유튜브', icon: 'img/icons/youtube.svg', color: '#ff0000', url: 'https://www.youtube.com/@childrenzone_cso' },
  { label: '스포티파이', icon: 'img/icons/spotify.svg', color: '#1db954', url: 'https://open.spotify.com/intl-ko/artist/2OdJuXkMIuC9orz4OrulDD' },
  { label: '멜론', icon: 'img/icons/melon.png', url: 'https://www.melon.com/artist/timeline.htm?artistId=5199956' },
  { label: '유튜브 뮤직', icon: 'img/icons/youtubemusic.svg', color: '#ff0000', url: 'https://music.youtube.com/channel/UClHNh_VGkKOMSz-wAtlKTNw' },
  { label: '애플 뮤직', icon: 'img/icons/applemusic.svg', color: '#fa243c', url: 'https://music.apple.com/kr/artist/어린이보호구역/6815109647' },
  { label: '벅스', icon: 'img/icons/bugs.png', url: 'https://music.bugs.co.kr/artist/20268309' },
  { label: '플로', icon: 'img/icons/flo.jpg', url: 'https://www.music-flo.com/detail/artist/414750393/track?sortType=POPULARITY&roleType=ALL' },
];
