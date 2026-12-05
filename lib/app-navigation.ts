export type AppDestination = { label: string; href: string; aliases: readonly string[] };
export const APP_DESTINATIONS: readonly AppDestination[] = [
  {label:"홈",href:"/home",aliases:["홈화면","홈페이지","메인화면","메인페이지","홈"]},
  {label:"친구 목록",href:"/friendmenu",aliases:["친구목록","친구페이지","친구메뉴","친구"]},
  {label:"1:1 채팅",href:"/avatar",aliases:["1:1채팅","1대1채팅","일대일채팅","개인채팅","디엠","dm","채팅목록"]},
  {label:"일반 단체채팅",href:"/groupchat",aliases:["일반단체채팅","단체채팅","그룹채팅","일반채팅","단톡방","단톡","단체방"]},
  {label:"회의방",href:"/meetingroom",aliases:["회의방","회의페이지","회의채팅"]},
  {label:"스파이방",href:"/spyroom",aliases:["스파이채팅","스파이방","스파이"]},
  {label:"프로필",href:"/profile",aliases:["내프로필","프로필페이지","프로필"]},
  {label:"설정",href:"/tools",aliases:["설정페이지","설정화면","설정"]},
  {label:"P 상점",href:"/points",aliases:["p상점","포인트상점","p지갑","포인트지갑","피상점","상점"]},
  {label:"커플 프로필",href:"/points?tab=couple",aliases:["커플프로필","커플상점"]},
  {label:"멤버십",href:"/upgrade",aliases:["프리미엄멤버십","라이트멤버십","멤버십","요금제","프리미엄","라이트"]},
  {label:"AI",href:"/robot",aliases:["일반ai","개인ai","ai페이지","로봇페이지","에이아이","로봇","ai"]},
  {label:"학습용 AI",href:"/studyai",aliases:["학습용ai","학습ai","학습용에이아이","공부ai","학습용"]},
  {label:"다이어리",href:"/diary",aliases:["다이어리","일기장","일기"]},
  {label:"플래너",href:"/planner",aliases:["플래너","할일목록","할일"]},
  {label:"달력",href:"/calendar",aliases:["달력","캘린더"]},
  {label:"내 방",href:"/my-room",aliases:["나의방","내방","낙서우편함"]},
  {label:"이벤트",href:"/events",aliases:["이벤트페이지","이벤트","채팅의왕"]},
  {label:"도움말",href:"/help",aliases:["도움말","사용법페이지","가이드페이지"]},
  {label:"앱 정보",href:"/tools/appinfo",aliases:["앱정보","공지사항"]},
  {label:"Q&A방",href:"/tools/contact",aliases:["q&a","qna","문의방","고객센터","문의하기"]},
  {label:"칭호",href:"/titles",aliases:["칭호상점","칭호목록","칭호"]},
  {label:"글꼴 설정",href:"/font",aliases:["글꼴설정","폰트설정","글꼴","폰트"]},
  {label:"숨긴 친구",href:"/friends/hidden",aliases:["숨긴친구","숨김친구"]},
  {label:"차단한 친구",href:"/friends/blocked",aliases:["차단한친구","차단친구","차단목록"]},
];
const normalize = (text: string) => text.normalize("NFKC").toLowerCase().replace(/\s+/g,"");
export function matchAppNavigation(input: string, requireCommand = false): { kind:"target"; page:AppDestination } | { kind:"ambiguous"; pages:AppDestination[] } | {kind:"none"} {
  const text=normalize(input);
  if (!text || text.length>160 || /https?:|javascript:|data:|www\.|:\/\/|[<>{}]/.test(text)) return {kind:"none"};
  // Explanations, quotations and negative requests must never cause an unexpected redirect.
  if (/["“”‘’「」]/.test(text) || /열지마|열지말|열어주지마|열어주지말|켜지마|이동하지|가지마|가지말|말고|하지마|하지말|취소|어떻게|설명|알려|방법|열면|가면|뭐야|무슨/.test(text)) return {kind:"none"};
  if (requireCommand && !/열어|켜줘|켜주|보여줘|보여주|띄워|이동|데려|가줘|가주|갈래|가고싶|들어가|open|goto/.test(text)) return {kind:"none"};
  const hits=APP_DESTINATIONS.flatMap(page=>page.aliases.flatMap(alias=>{const word=normalize(alias),at=text.indexOf(word);return at<0?[]:[{page,at,end:at+word.length}];}));
  const specific=hits.filter(hit=>!hits.some(other=>other!==hit && other.at<=hit.at && other.end>=hit.end && other.end-other.at>hit.end-hit.at));
  const pages=Array.from(new Map(specific.map(hit=>[hit.page.href,hit.page])).values());
  return pages.length===1 ? {kind:"target",page:pages[0]} : pages.length>1 ? {kind:"ambiguous",pages} : {kind:"none"};
}
