import { translator } from "@/lib/language";
import { VisitPreference } from "@/components/VisitTracker";

export default function PrivacyPage({ zh = false }: { zh?: boolean }) {
  const t = translator(zh);
  return (
    <main className="max-w-3xl mx-auto px-6 lg:px-8 py-16">
      <p className="text-[#d4a012] text-xs uppercase tracking-[0.3em] mb-4">{t("Privacy", "隐私保护")}</p>
      <h1 className="font-serif text-4xl text-neutral-900 mb-8">{t("Privacy Policy", "隐私政策")}</h1>
      <div className="w-16 h-0.5 bg-[#d4a012] mb-10" />

      <div className="space-y-6 text-neutral-700 leading-relaxed">
        <p>{t(
          "April’s visitor log uses a temporary tab ID to measure visits, referral domains or channels, approximate city, device type, pages viewed and active time. Signed-in visits are linked to your account. Records are cleared after 90 days. The log excludes raw IP addresses, form entries and search terms. You can opt out below or with Global Privacy Control or Do Not Track.",
          "April 的站内访问统计使用临时标签页编号，记录来源域名或渠道、大致城市、设备类型、浏览页面和活跃时间。登录后的访问会与您的账号关联。记录在 90 天后清除，不保存原始 IP、表单内容或搜索词。您可在下方关闭统计，也可使用浏览器的全球隐私控制或请勿跟踪设置。"
        )}</p>
        <VisitPreference zh={zh} />
        {zh ? <>
          <p>您在 aprilzhaohome.com 创建账户时，我们会收集您的邮箱、选填的姓名及房源偏好。我们使用这些信息管理您的账户，并将您所选湾区城市的新房源通过邮件发给您。</p>
          <p>搜索理想房屋无需注册。申请保存时，我们会暂存地址、房屋信息、预算及提醒设置，确认后将其保存至您的账户。您可以随时删除。仅在您开启提醒后，我们才会发送相似房源邮件。</p>
          <p>我们不会出售您的信息。仅在网站运营所需的范围内，我们会与服务提供商共享信息，包括负责数据存储的 Supabase 和负责发送邮件的 Resend。</p>
          <p>您可以通过每封邮件底部的链接一键退订，也可以随时在<a href="/zh/portal" className="underline">客户中心</a>更改关注的城市。如需删除账户，请发邮件至 <a href="mailto:aprilcasf@gmail.com" className="underline">aprilcasf@gmail.com</a>。</p>
          <p className="text-sm text-neutral-500">最后更新：2026 年 12 月。</p>
        </> : <>
        <p>
          When you create an account on aprilzhaohome.com we collect your email, optional name and listing preferences. We use this information to run your
          account and to email you new Bay Area real-estate listings that match
          the cities you select.
        </p>
        <p>Dream Home searches require no account. When you request a save, we temporarily hold the address, home details, budget and alert choice. Once confirmed, you can reopen or delete them in your account. We email similar listings only if you opt in.</p>
        <p>
          We never sell your information. We share it only with service providers
          needed to operate the site (Supabase for data storage, Resend for email).
        </p>
        <p>
          You can unsubscribe from every email using the one-click link in the
          footer of each message, or change your city preferences at any time from
          your <a href="/portal" className="text-[#d4a012] underline">portal dashboard</a>.
          To delete your account, email{" "}
          <a href="mailto:aprilcasf@gmail.com" className="text-[#d4a012] underline">
            aprilcasf@gmail.com
          </a>.
        </p>
        <p className="text-sm text-neutral-500">
          Last updated: December 2026.
        </p>
        </>}
      </div>
    </main>
  );
}
