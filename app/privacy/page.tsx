import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ShieldCheck, Mail } from "lucide-react";
import styles from "./privacy.module.css";

export const metadata: Metadata = {
  title: "개인정보 처리방침 | WAGIE",
  description: "와기가 처리하는 개인정보, 이용 목적, 보관과 삭제, 권한 및 개인정보 문의 방법을 안내합니다.",
};

export default function PrivacyPage() {
  return <main className={styles.page}>
    <header className={styles.top}><Link href="/" aria-label="와기 시작 화면"><ChevronLeft size={20} /> WAGIE</Link><span>PRIVACY</span></header>
    <article className={styles.document}>
      <div className={styles.badge}><ShieldCheck size={24} aria-hidden="true" /></div>
      <h1>개인정보 처리방침</h1>
      <p className={styles.date}>시행일 · 2026년 12월 6일</p>
      <p>WAGIE(와기)는 이용자의 개인정보를 소중하게 다루며, 서비스에서 어떤 정보를 왜 처리하는지 안내합니다. 이 방침은 와기 웹사이트와 와기 앱에 적용됩니다.</p>

      <section><h2>1. 운영자와 개인정보 문의</h2>
        <p>운영자 및 개인정보 보호 담당: 심현보(WAGIE 운영자)</p>
        <a className={styles.contact} href="mailto:hbsim0605@gmail.com"><Mail size={18} aria-hidden="true" /> hbsim0605@gmail.com</a>
        <p>개인정보 열람·정정·삭제·처리정지·동의 철회와 관련된 요청은 위 이메일로 보내 주세요. 요청자의 본인 여부를 확인한 뒤 필요한 조치를 안내합니다. 비밀번호를 이메일로 보내지 마세요.</p>
      </section>

      <section><h2>2. 처리하는 정보와 목적</h2>
        <div className={styles.tableWrap}><table><thead><tr><th>구분</th><th>정보</th><th>목적</th></tr></thead><tbody>
          <tr><th>회원가입·로그인</th><td>이메일, 비밀번호, 닉네임, 생년월일, 전화번호, 계정 식별자</td><td>회원 식별, 로그인, 계정 관리 및 친구 연결. 비밀번호 인증은 Firebase Authentication에서 처리합니다.</td></tr>
          <tr><th>선택한 소셜 로그인</th><td>Google·Apple가 제공하는 계정 식별자, 동의한 이메일과 표시 이름, 인증 결과</td><td>선택한 제공자로 가입·로그인합니다. 제공자 비밀번호는 와기가 수집하지 않으며, Apple 이메일 가리기를 사용할 수 있습니다.</td></tr>
          <tr><th>프로필·친구</th><td>프로필 사진, 배경, 상태 메시지, 꾸미기 설정, 친구 관계, 차단·숨김 설정</td><td>프로필 표시, 친구 관리 및 이용 환경 제공</td></tr>
          <tr><th>대화·공유</th><td>메시지, 사진, 동영상, 음성 메시지, 손글씨·이모티콘, 참여 방, 발신자·발송 시각·읽음 정보</td><td>메시지 전달, 동기화, 검색 및 대화 기능 제공</td></tr>
          <tr><th>AI</th><td>AI에 보낸 질문·첨부 자료, 답변, 대화 제목·기록 및 응답 관련 설정</td><td>일반·학습용 AI 답변, 대화 관리 및 요청한 자료 분석</td></tr>
          <tr><th>기타 선택 기능</th><td>다이어리·일정 등 직접 작성한 기록, P 지갑·선물·구매 내역, 멤버십, 이벤트 참여, 평가·문의 내용</td><td>이용자가 선택한 기능 제공 및 이용 내역 관리</td></tr>
          <tr><th>알림·기술 정보</th><td>푸시 토큰, 알림 설정·내역, 인증 세션, 접속 IP·요청 시각·오류 등 서버 운영에 필요한 정보</td><td>알림 전달, 로그인 유지, 보안 및 장애 대응</td></tr>
          <tr><th>서비스 이용 활동</th><td>마지막 앱 접속 시각, 최근 24시간의 주요 화면 이용 기록과 채팅 전송·AI 질문 시각 및 건수. 운영자가 지정한 심사용 테스트 계정의 기능 실행 시각과 결과.</td><td>관리자의 서비스 이용 현황 확인 및 심사용 기능 오류 진단</td></tr>
        </tbody></table></div>
        <p>사진·동영상·음성·프로필·게시물 등 선택 정보는 이용자가 해당 기능에서 직접 선택하거나 작성한 경우 처리합니다. 다른 사람의 개인정보나 민감한 정보는 공유 전 신중하게 확인해 주세요.</p>
      </section>

      <section><h2>3. 카메라·마이크·사진·위치 권한</h2>
        <ul>
          <li><strong>카메라:</strong> 사진 촬영과 영상통화 등 선택한 기능에서 사용합니다.</li>
          <li><strong>마이크:</strong> 통화, 음성 메시지, 받아쓰기와 AI 음성 대화에서 사용합니다. 브라우저·운영체제의 음성 인식 기능을 이용할 경우 해당 제공자의 음성 처리 방식이 적용될 수 있습니다.</li>
          <li><strong>사진:</strong> 직접 선택한 사진·영상의 첨부, 프로필 설정 및 이미지 저장에 사용합니다.</li>
          <li><strong>위치:</strong> 허용한 경우 AI 화면을 사용하는 동안 현재 위치를 갱신하여 날씨·주변 장소 질문에 활용합니다. 서버 요청에는 소수점 둘째 자리로 반올림한 좌표를 사용합니다. 다른 화면으로 이동하거나 앱이 백그라운드로 전환되면 위치 갱신을 중지합니다. 별도의 이동 경로 기록은 만들지 않습니다. 다만 답변에 포함된 지역명·날씨 등은 대화 기록에 남을 수 있습니다.</li>
        </ul>
        <p>기기 설정에서 권한을 변경하거나 철회할 수 있습니다. 권한을 허용하지 않아도 해당 권한이 필요하지 않은 기능을 사용할 수 있습니다. AI 위치 사용은 AI 화면에서도 끌 수 있습니다.</p>
      </section>

      <section><h2>4. 다른 이용자와의 공유</h2>
        <p>프로필과 닉네임 등은 서비스 내 표시 범위에 따라 다른 이용자에게 보일 수 있습니다. 메시지·첨부 자료는 선택한 대화 상대나 참여 방에 공유되며, 문의 게시판 등 공동 공간에 작성한 내용은 그 공간의 이용자가 볼 수 있습니다. 통화 시 연결을 위해 상대방 또는 중계 서버가 네트워크 연결 정보를 처리할 수 있습니다.</p>
        <p>상대방이 별도로 저장·다운로드·촬영한 사본은 와기에서 삭제하더라도 상대방 기기에서 자동으로 지워지지 않을 수 있습니다.</p>
      </section>

      <section><h2>5. 서비스 제공업체와 국외 처리</h2>
        <p>와기는 다음 외부 서비스를 기능 제공에 사용합니다. 해당 기능을 사용하면 필요한 정보가 제공업체에 전송될 수 있으며, 국외 사업자의 서버에서 처리될 수 있습니다.</p>
        <ul>
          <li><strong>Google Firebase:</strong> 계정 인증, 데이터베이스·파일 저장, 실시간 동기화 및 푸시 알림을 위해 계정 정보·작성 콘텐츠·푸시 토큰 등을 처리합니다. iOS 알림 전달에는 Apple의 알림 서비스가 관여할 수 있습니다.</li>
          <li><strong>Google·Apple 로그인:</strong> 이용자가 선택한 경우 해당 제공자가 본인 인증과 동의 절차를 처리합니다. 제공자별 연결 설정이 완료된 환경에서만 이용할 수 있습니다.</li>
          <li><strong>Vercel:</strong> 웹사이트·API 호스팅과 요청 처리를 위해 접속·요청 정보 및 API로 전달한 데이터를 처리합니다.</li>
          <li><strong>Groq:</strong> AI에 보낸 대화와 분석에 필요한 첨부 자료 등을 처리해 답변을 생성합니다. 웹 검색을 사용하는 경우 검색에 필요한 질의가 검색 제공자에게 전달될 수 있습니다.</li>
          <li><strong>Open-Meteo:</strong> 날씨 질문 시 지역명 또는 반올림한 좌표로 지역 검색·날씨 예보를 요청합니다.</li>
        </ul>
        <p>처리 위치와 제공업체의 보관 방식은 사용 서비스 및 제공업체 설정·정책에 따라 달라질 수 있습니다. 국외 처리에 관한 문의나 처리 중단 요청은 개인정보 문의 이메일로 보내 주세요. AI·날씨 등 선택 기능을 사용하지 않거나 계정 삭제를 요청할 수 있으며, 중단 시 관련 기능 제공이 제한될 수 있습니다.</p>
        <p>제공업체 안내: <a href="https://firebase.google.com/support/privacy" target="_blank" rel="noopener noreferrer">Firebase</a> · <a href="https://vercel.com/legal/privacy-policy" target="_blank" rel="noopener noreferrer">Vercel</a> · <a href="https://groq.com/privacy-policy/" target="_blank" rel="noopener noreferrer">Groq</a> · <a href="https://open-meteo.com/en/terms" target="_blank" rel="noopener noreferrer">Open-Meteo</a></p>
      </section>

      <section><h2>6. 보관과 삭제</h2>
        <p>계정 및 서비스 정보는 계정을 유지하고 관련 기능을 제공하는 동안 보관합니다. 이용자가 직접 삭제할 수 있는 메시지·기록은 해당 기능에서 삭제할 수 있습니다. 앱의 최근 알림 화면은 최근 한 달 내역을 표시하며, 표시 기간이 끝나는 것과 서버에서 삭제되는 것은 다를 수 있습니다.</p>
        <p><strong>계정 삭제:</strong> 프로필 하단의 ‘계정 탈퇴’에서 요청할 수 있습니다. 현재 탈퇴 처리에서는 로그인 계정과 기본 프로필, 친구 관계·요청, 차단·숨김·알림 관련 일부 정보와 P 지갑 등을 정리하고 일반 단체·회의방의 참여 목록에서 제거합니다.</p>
        <p>이미 전송한 메시지·첨부 파일, 다른 사람이 참여하는 공유 콘텐츠와 일부 별도 기능 기록은 탈퇴만으로 모두 자동 삭제되지 않을 수 있습니다. 남은 개인 기록이나 첨부 파일의 삭제가 필요하면 탈퇴 전 직접 삭제하거나 위 이메일로 요청해 주세요. 삭제 범위와 처리 결과를 안내합니다.</p>
        <p>삭제 대상 전자 정보는 데이터베이스·저장소에서 삭제하는 방법으로 처리합니다. 법령상 보존이 필요한 정보는 해당 법령의 보존 목적과 기간에 한해 별도 보관하며, 구체적인 보존 근거와 대상은 요청 시 안내합니다.</p>
      </section>

      <section><h2>7. 기기에 저장되는 정보와 보호 조치</h2>
        <p>로그인 상태, 입력 중인 메시지, 화면 테마·글씨체·알림 등 설정을 유지하기 위해 브라우저 저장소와 캐시를 사용합니다. 브라우저·기기 설정에서 삭제할 수 있으며, 이 경우 로그인이 해제되거나 임시 저장 내용·설정이 사라질 수 있습니다.</p>
        <p>전송 구간의 HTTPS, 인증 및 데이터 접근 제어를 사용합니다. 메시지와 첨부 자료는 전달·동기화에 필요한 서버에 저장될 수 있습니다. 이 방침은 메시지가 종단간 암호화된다고 보장하는 안내가 아닙니다.</p>
      </section>

      <section><h2>8. 아동의 개인정보</h2><p>만 14세 미만 이용자의 개인정보 처리에는 법정대리인 동의 등 필요한 절차가 마련되어야 합니다. 현재 회원가입에는 법정대리인 동의를 확인하는 별도 절차가 마련되어 있지 않습니다. 아동의 개인정보 처리나 법정대리인의 권리 행사에 관한 요청은 개인정보 문의 이메일로 보내 주세요. 필요한 본인·관계 확인 후 해당 정보의 처리 중단·삭제 등 조치를 안내합니다.</p></section>
      <section><h2>9. 방침 변경</h2><p>처리하는 정보나 이용 목적 등이 변경되면 이 페이지의 시행일과 내용을 갱신하고, 중요한 변경은 앱 내 공지 등으로 안내합니다.</p></section>
      <footer className={styles.footer}><Link href="/help">도움말</Link><Link href="/">와기 시작 화면</Link></footer>
    </article>
  </main>;
}
