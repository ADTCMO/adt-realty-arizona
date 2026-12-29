import EqualHousingLogo from "./EqualHousingLogo";
import { LeadForm } from "./components/LeadForm";
import "./seller-section.css";

import { AgentFooter, agentContactLabel } from "./components/PublicAgent";
import type { PublishedAgent } from "../lib/published-agent";

export default function Homepage({ agent, routingMode = 'brokerage' }: { agent?: PublishedAgent; routingMode?: 'brokerage' | 'agent' | 'unavailable' }) {
  // Every published page keeps operational identity. The server registry, never
  // an old browser flag, decides whether the current request uses agent or brokerage delivery.
  const agentRouting = !!agent;
  const buyerToolsUrl = agent
    ? `https://acebuyer.adtrealtyaz.com/?view=tools&utm_source=adt-agent-${encodeURIComponent(agent.slug)}&utm_medium=referral&utm_campaign=adt-agent-page${agentRouting ? `&agentSlug=${encodeURIComponent(agent.slug)}&agentPublicationVersion=${encodeURIComponent(agent.publication_version)}` : ""}`
    : "https://acebuyer.adtrealtyaz.com/?view=tools";
  return <>
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "WebPage",
        "@id": agent ? `https://www.adtrealtyaz.com/${agent.slug}#webpage` : "https://www.adtrealtyaz.com/#webpage",
        url: agent ? `https://www.adtrealtyaz.com/${agent.slug}` : "https://www.adtrealtyaz.com/",
        name: "Arizona Real Estate | Buy, Sell & Local Guides | ADT Realty",
        description: "Explore free homebuyer tools and education, home-value estimates, Community Heroes savings, Arizona area guides and real estate career opportunities with ADT Realty.",
        inLanguage: "en-US",
        isPartOf: { "@id": "https://www.adtrealtyaz.com/#website" },
        about: { "@id": "https://www.adtrealtyaz.com/#organization" },
        publisher: { "@id": "https://www.adtrealtyaz.com/#organization" },
        significantLink: [
          "https://acebuyer.adtrealtyaz.com/?view=tools",
          "https://www.adtrealtyaz.com/#sellers",
          "https://www.adtrealtyaz.com/hero",
          "https://www.adtrealtyaz.com/moving-to-arizona",
          "https://www.adtrealtyaz.com/mike-dingman",
          "https://www.adtrealtyaz.com/join",
        ],
      }).replace(/</g, "\\u003c") }}
    />
    <link rel="preload" as="image" href="/hero-arizona-bright.webp" media="(min-width: 761px)" fetchPriority="high"/>
    <link rel="preload" as="image" href="/hero-arizona-mobile.webp" media="(max-width: 760px)" fetchPriority="high"/>
    <style>{`
      .homeFooter{flex-wrap:wrap}.homeFooter .footerAreaGuides{flex-basis:100%;order:3;width:100%}.homeFooter>p{margin-left:auto}
      @media(max-width:760px){.homeFooter{align-items:center;text-align:center}.homeFooter>p{margin-left:0}.homeFooter .footerAreaGuides{order:0;margin:10px auto}.footerAreaGuides ul{display:grid;grid-template-columns:1fr 1fr;gap:22px 16px}}
      .footerAreaGuides{max-width:1000px;margin:26px auto;padding:24px 0;border-top:1px solid #cfd7e3;border-bottom:1px solid #cfd7e3}
      .footerAreaGuides h2{font-size:14px;letter-spacing:.12em;text-transform:uppercase;margin:0 0 18px}
      .footerAreaGuides ul{display:flex;flex-wrap:wrap;justify-content:center;gap:20px 32px;list-style:none;margin:0;padding:0}
      .footerAreaGuides li{display:flex;flex-direction:column;align-items:center;gap:5px;font-size:14px;line-height:1.5}
      .footerAreaGuides a{font-weight:750;text-decoration:underline;text-underline-offset:4px;padding:8px 0}
      .footerAreaGuides a:focus-visible{outline:3px solid currentColor;outline-offset:5px}
      .footerAreaGuides small{font-size:12px;opacity:.8}
      #home.hero{min-height:485px;display:grid;place-items:center;background:linear-gradient(0deg,rgba(0,17,54,.46),rgba(0,17,54,.01) 70%),url('/hero-arizona-bright.webp') center 52%/cover no-repeat}
      #home .heroContent{text-align:center;margin-top:70px;padding:30px;max-width:none}
      #home .heroContent h1{font-size:clamp(40px,4.5vw,68px);line-height:normal;letter-spacing:-.04em;text-shadow:0 2px 8px rgba(0,16,47,.72)}
      #home .heroContent p{max-width:none;font-size:clamp(17px,1.5vw,23px);font-weight:700;margin:10px 0 24px;text-shadow:0 2px 6px rgba(0,16,47,.65)}
      #home .actions{justify-content:center;gap:26px}
      #home .actions .button{min-width:230px}
      #home .actions .outline{border-color:#fff;background:rgba(0,19,67,.10)}
      .homeValues{min-height:108px;padding:16px clamp(28px,6vw,88px) 20px;display:flex;flex-direction:column;justify-content:center;background:radial-gradient(ellipse at center,rgba(1,26,89,.12) 0%,rgba(1,26,89,.045) 48%,rgba(255,255,255,0) 78%),linear-gradient(180deg,rgba(1,26,89,.08) 0%,#fff 88%);color:#011a59;text-align:center;border-bottom:1px solid rgba(1,26,89,.08)}
      .homeValues>p{margin:0 0 10px;font-size:10px;font-weight:800;letter-spacing:.3em;text-transform:uppercase;color:#b00101}
      .homeValuesList{display:grid;grid-template-columns:1fr 1.65fr 1fr;align-items:center;max-width:1260px;width:100%;margin:auto}
      .homeValuesList strong{min-height:38px;padding:0 28px;display:flex;align-items:center;justify-content:center;font-size:clamp(14px,1.3vw,20px);line-height:1.15;letter-spacing:.015em;text-transform:uppercase}
      .homeValuesList strong+strong{border-left:2px solid #b00101}
      #buyers{position:relative;min-height:430px;display:block;overflow:hidden;background:#fff}
      #buyers .buyerImage{position:absolute;top:0;right:0;bottom:0;left:38%;background-image:linear-gradient(270deg,#fff 0%,rgba(255,255,255,.18) 20%,rgba(255,255,255,0) 42%),url('/homebuyer-couple-mobile.webp');background-size:cover;background-position:30% center;transform:scaleX(-1)}
      #buyers .buyerImage:after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,#fff 0%,rgba(255,255,255,.96) 8%,rgba(255,255,255,.68) 22%,rgba(255,255,255,.16) 40%,rgba(255,255,255,0) 56%)}
      #buyers .splitCopy{position:relative;z-index:2;width:min(52%,650px);min-height:430px;padding:48px 30px 48px clamp(35px,calc((100vw - 1180px)/2),110px);justify-content:center;background:transparent}
      #buyers .splitCopy>p:not(.eyebrow){max-width:510px}
      @media (max-width:760px){
        #home.hero{min-height:370px;height:370px;place-items:center;background:linear-gradient(0deg,rgba(0,17,54,.54),rgba(0,17,54,.04) 72%),url('/hero-arizona-mobile.webp') center 58%/cover no-repeat}
        #home .heroContent{text-align:center;margin-top:18px;padding:18px 20px;max-width:none}
        #home .heroContent h1{font-size:34px;line-height:1.02}
        #home .heroContent p{font-size:15px;line-height:1.35;margin:9px 0 16px}
        #home .actions{justify-content:center;gap:8px}
        #home .actions .button{width:100%;min-width:0;min-height:44px;padding:12px 20px}
        #buyers.split.buyer{display:block!important;min-height:0!important;height:auto!important;padding:0!important;position:relative!important;overflow:hidden!important;background:#fff!important}
        #buyers .buyerImage.splitImage{display:block!important;position:relative!important;inset:auto!important;width:100%!important;height:190px!important;min-height:190px!important;margin:0!important;background-image:linear-gradient(to bottom,rgba(255,255,255,0) 0%,rgba(255,255,255,0) 50%,rgba(255,255,255,.25) 66%,rgba(255,255,255,.78) 84%,#fff 100%),url('/homebuyer-couple-mobile.webp')!important;background-size:cover!important;background-position:37% 46%!important;transform:scaleX(-1)!important;z-index:1!important}
        #buyers .buyerImage:after{display:none!important}
        #buyers .splitCopy{display:flex!important;position:relative!important;width:100%!important;height:auto!important;min-height:0!important;margin:-46px 0 0!important;padding:0 24px 30px!important;z-index:2!important;justify-content:flex-start!important;background:transparent!important}
        #buyers .redRule{margin:0 0 7px!important}
        #buyers .eyebrow{margin:0 0 6px!important}
        #buyers .splitCopy h2{margin:0 0 10px!important}
        #buyers .splitCopy>p:not(.eyebrow){margin:0 0 13px!important;line-height:1.48!important}
        #buyers .splitCopy .button{margin:0!important;width:100%!important}
        #buyers .splitCopy small{margin-top:8px!important}
        #sellers .compactForm{gap:10px;padding-top:18px;padding-bottom:18px}
        #sellers .compactForm label{margin:0}
        #sellers .compactForm input{height:44px;margin-top:4px;padding:10px 12px}
        #sellers .compactForm .button{height:48px;margin-top:2px}
        #sellers .compactForm small{margin-top:0}
        #sellers .compactForm .formStatus{min-height:0}
        .homeValues{min-height:96px;padding:13px 10px 17px}
        .homeValues>p{margin-bottom:8px;font-size:9px}
        .homeValuesList{grid-template-columns:1fr 1.55fr 1fr}
        .homeValuesList strong{min-height:42px;padding:0 8px;font-size:clamp(9px,2.55vw,12px);line-height:1.25}
        .homeValuesList strong+strong{border-left:1px solid #b00101;border-top:0}
      }

      #join.joinTeaser{padding:0 0 58px;background:#fff;overflow:hidden}
      .joinTeaserInner{max-width:none;margin:auto}
      .joinTeaserTop{position:relative;min-height:440px;display:flex;align-items:center;isolation:isolate}
      .joinTeaserCopy{position:relative;z-index:2;width:51%;margin-left:auto;padding:66px max(24px,calc((100vw - 1180px)/2)) 66px 24px}
      .joinTeaserCopy h2{font-size:clamp(36px,4.2vw,58px);line-height:1.04;letter-spacing:-.045em;margin:0 0 22px;max-width:590px}
      .joinTeaserCopy h2 span{color:var(--red)}
      .joinTeaserPromise{font-size:clamp(18px,1.8vw,22px);line-height:1.55;color:#536078;max-width:510px;margin:0}
      .joinTeaserPromise strong{color:var(--navy);font-weight:700}
      .joinTeaserArt{position:absolute;inset:0 25% 0 0;z-index:0}
      .joinTeaserArt img{display:block;width:100%;height:100%;object-fit:cover;object-position:42% 38%;transform:scaleX(-1)}
      .joinTeaserArt:after{content:'';position:absolute;inset:0;background:linear-gradient(270deg,#fff 0%,rgba(255,255,255,.98) 13%,rgba(255,255,255,.7) 29%,rgba(255,255,255,0) 49%),linear-gradient(0deg,#fff 0%,rgba(255,255,255,0) 19%)}
      .joinTeaserHighlights{max-width:1180px;margin-left:auto;margin-right:auto;padding-left:24px;padding-right:24px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:35px;margin-top:12px;padding-top:28px;border-top:1px solid #cfd7e3}
      .joinTeaserHighlight>span{font-size:12px;letter-spacing:.16em;font-weight:800;color:var(--red)}
      .joinTeaserHighlight h3{font-size:21px;line-height:1.2;margin:10px 0}
      .joinTeaserHighlight p{font-size:16px;line-height:1.65;color:#536078;margin:0}
      .joinTeaserAction{margin-top:30px;margin-left:max(24px,calc((100vw - 1132px)/2))}
      .joinTeaserAction:focus-visible{outline:3px solid var(--navy);outline-offset:4px}
      .homeHeroes{position:relative;min-height:470px;display:flex;align-items:center;overflow:hidden;background:#011a59;color:#fff;isolation:isolate}
      .homeHeroes:before{content:'';position:absolute;z-index:-2;inset:0;background:url('/community-heroes-bg-v2.webp') 63% center/cover no-repeat}
      .homeHeroes:after{content:'';position:absolute;z-index:-1;inset:0;background:linear-gradient(90deg,#011a59 0%,rgba(1,26,89,.96) 34%,rgba(1,26,89,.54) 58%,rgba(1,26,89,.08) 82%)}
      .homeHeroesCopy{width:min(600px,52%);margin-left:max(28px,calc((100vw - 1180px)/2));padding:48px 30px 42px 0}
      .homeHeroesLogo{display:block;width:220px;height:112px;object-fit:contain;object-position:left center;margin-bottom:12px;filter:drop-shadow(0 0 10px rgba(255,255,255,.95)) drop-shadow(0 0 24px rgba(255,255,255,.72))}
      .homeHeroesCopy h2{font-size:clamp(38px,4vw,58px);line-height:1;margin:0 0 18px}
      .homeHeroesCopy>p{font-size:17px;line-height:1.6;color:#e5ebf5;max-width:560px}
      .homeHeroesActions{display:flex;gap:14px;margin-top:26px}.homeHeroesActions .outline{border-color:#fff;color:#fff;background:transparent}
      .homeHeroGroups{display:flex;flex-wrap:wrap;gap:10px 24px;margin-top:28px;padding-top:20px;border-top:1px solid rgba(255,255,255,.3);font-size:12px;font-weight:750}
      @media(max-width:760px){
        #join.joinTeaser{padding:0 0 42px}
        .joinTeaserTop{display:flex;flex-direction:column;min-height:0}
        .joinTeaserCopy{width:100%;padding:0 24px 12px;order:2;margin-top:-20px}
        .joinTeaserArt:after{background:linear-gradient(0deg,#fff 0%,rgba(255,255,255,.85) 9%,rgba(255,255,255,0) 30%)}
        .joinTeaserArt img{object-position:22% 27%}
        .joinTeaserCopy h2{font-size:38px;margin-bottom:16px}
        .joinTeaserArt{position:relative;inset:auto;width:100%;height:290px;order:1}
        .joinTeaserHighlights{grid-template-columns:1fr;gap:22px;margin-top:26px;padding-top:24px}
        .joinTeaserHighlight{position:relative;padding-left:34px}
        .joinTeaserHighlight>span{position:absolute;left:0;top:4px}
        .joinTeaserHighlight h3{margin:0 0 7px;font-size:20px}
        .joinTeaserAction{width:calc(100% - 48px);margin-left:24px;padding-left:16px;padding-right:16px}
        .homeHeroes{min-height:0;display:block;background:#011a59}
        .homeHeroes:before{height:310px;bottom:auto;background-position:62% 32%;background-size:cover}
        .homeHeroes:after{background:linear-gradient(180deg,rgba(1,26,89,0) 0%,rgba(1,26,89,.08) 27%,rgba(1,26,89,.76) 43%,#011a59 57%)}
        .homeHeroesCopy{position:relative;width:100%;margin:0;padding:275px 22px 30px}
        .homeHeroesLogo{position:absolute;top:20px;left:22px;width:158px;height:82px;margin:0;filter:drop-shadow(0 0 11px rgba(255,255,255,1)) drop-shadow(0 0 28px rgba(255,255,255,.88))}
        .homeHeroesCopy h2{max-width:360px;font-size:34px;line-height:1.04;margin-bottom:13px}
        .homeHeroesCopy>p{font-size:15px;line-height:1.5;margin:0}
        .homeHeroesActions{flex-direction:column;gap:10px;margin-top:20px}
        .homeHeroesActions .button{width:100%}
        .homeHeroGroups{gap:8px 15px;margin-top:20px;padding-top:15px;font-size:10px;line-height:1.35}
      }
    `}</style>
    <header className="siteHeader">
      <a className="brand" href="#home" aria-label="ADT Realty Arizona home"><img src="/adt-realty-arizona-outline.png" alt="ADT Realty Arizona" /></a>
      <nav aria-label="Main navigation"><a href="#buyers">Buy</a><a href="#sellers">Sell</a><a href="#community-heroes">Community Heroes</a>{!agent && <a href="/mike-dingman">Meet Our Arizona Broker</a>}<a href="#join">Join ADT</a></nav>
      <a className="button red headerButton" href="#contact">{agentContactLabel(agent)} <span>›</span></a>
      <details className="mobileMenu"><summary aria-label="Open navigation"><span/><span/><span/></summary><div><a href="#buyers">Buy</a><a href="#sellers">Sell</a><a href="#community-heroes">Community Heroes</a>{!agent && <a href="/mike-dingman">Meet Our Arizona Broker</a>}<a href="#join">Join ADT</a><a href="#contact">{agentContactLabel(agent)}</a></div></details>
    </header>

    <main>
      <section id="home" className="hero"><div className="heroContent"><h1>ADT REALTY — ARIZONA</h1><p>Your Move. Our Commitment.</p><div className="actions"><a className="button red" href="#buyers">Buy a Home <span>›</span></a><a className="button outline" href="#sellers">Sell a Home <span>›</span></a></div></div></section>

      <section className="homeValues" aria-labelledby="homeValuesTitle"><p id="homeValuesTitle">What Guides Us</p><div className="homeValuesList"><strong>Helping Others</strong><strong>Do the Right Thing. Every Time.</strong><strong>Build Relationships</strong></div></section>

      <section id="buyers" className="split buyer"><div className="splitImage buyerImage" role="img" aria-label="A couple outside their new Arizona home" /><div className="splitCopy"><div className="redRule"/><p className="eyebrow">Buying in Arizona</p><h2>Your Path to Homeownership Starts Here</h2>{!agent && process.env.IDX_LIVE_ENABLED === "1" && process.env.IDX_HOSTING_CONFIRMED === "1" ? <><p>Start your home search here. Explore current Arizona homes for sale without registration.</p><a className="button red" href="/homes">Search Homes <span>›</span></a></> : <><p>Buying a home is exciting. Explore our free tools and homebuyer education.</p><a className="button red" href={buyerToolsUrl}>Explore Free Buyer Tools <span>›</span></a></>}</div></section>

      <section id="sellers" className="seller sellerSellerLayout"><div className="sellerVisual" role="img" aria-label="ADT Realty For Sale sign in an Arizona yard"/><div className="sellerForm"><div className="redRule"/><p className="eyebrow light">Selling in Arizona</p><h2>What’s My Home Worth?</h2><p>Enter your address for a free automated home-value estimate, then explore tools to understand your potential proceeds and prepare for your next move.</p><LeadForm type="seller" agentSlug={agent?.slug} agentPublicationVersion={agent?.publication_version} agentRouting={agentRouting} /></div></section>

      <section id="community-heroes" className="homeHeroes" aria-labelledby="homeHeroesTitle"><div className="homeHeroesCopy"><img className="homeHeroesLogo" src="/community-heroes-logo.png" alt="ADT Realty Community Heroes"/><h2 id="homeHeroesTitle">Heroes, We Have Your Back.</h2><p>ADT Realty proudly offers meaningful homebuying and selling savings to the people who serve our communities.</p><div className="homeHeroGroups"><span>Military &amp; Veterans</span><span>Law Enforcement</span><span>Firefighters &amp; EMS</span><span>Healthcare</span><span>Educators &amp; School Staff</span></div><div className="homeHeroesActions"><a className="button red" href={agentRouting ? `/hero?agentSlug=${encodeURIComponent(agent!.slug)}&agentPublicationVersion=${encodeURIComponent(agent!.publication_version)}` : "/hero"}>Learn More <span>›</span></a></div></div></section>

      <section id="join" className="join joinTeaser" aria-labelledby="joinTeaserTitle">
        <div className="joinTeaserInner">
          <div className="joinTeaserTop">
            <div className="joinTeaserCopy"><div className="redRule"/><p className="eyebrow">Join ADT Realty</p><h2 id="joinTeaserTitle">A Brokerage Built <span>Around You.</span></h2><p className="joinTeaserPromise">You don’t join ADT to work for us.<br/><strong>We go to work for you.</strong></p></div>
            <div className="joinTeaserArt"><img src="/join-agent-keys.webp" alt="A real estate agent offering house keys outside an Arizona home" loading="lazy" width="1672" height="941"/></div>
          </div>
          <div className="joinTeaserHighlights">
            <div className="joinTeaserHighlight"><span aria-hidden="true">01</span><h3>More Opportunity</h3><p>Company-provided leads that create more conversations and opportunities to grow.</p></div>
            <div className="joinTeaserHighlight"><span aria-hidden="true">02</span><h3>Tools That Work for You</h3><p>Your personal website, ACE Buyer and Seller tools, and automated marketing.</p></div>
            <div className="joinTeaserHighlight"><span aria-hidden="true">03</span><h3>Support to Build Your Business</h3><p>Practical training, coaching, and accessible leadership.</p></div>
          </div>
          <a className="button red joinTeaserAction" href={agentRouting ? `/join?agentSlug=${encodeURIComponent(agent!.slug)}&agentPublicationVersion=${encodeURIComponent(agent!.publication_version)}` : "/join"}>Discover the ADT Advantage <span aria-hidden="true">›</span></a>
        </div>
      </section>

      <section id="contact" className="contact"><div><div className="redRule"/><p className="eyebrow light">Connect with ADT Realty</p><h2>Let’s Talk About Your Next Move.</h2><p>Looking to buy a home, need to sell, or interested in joining the ADT Realty team? Reach out—we’d love to hear about your goals and help you take the next step.</p></div><LeadForm type="contact" agentSlug={agent?.slug} agentPublicationVersion={agent?.publication_version} agentRouting={agentRouting} agentName={agent?.full_name} agentEmail={agent?.email} /></section>
    </main>

    {agent && <AgentFooter agent={agent} routingMode={routingMode} />}
    <footer className="homeFooter"><img src="/adt-realty-arizona-outline.png" alt="ADT Realty Arizona"/><div className="footerValues"><span>Helping Others</span><span>Do the Right Thing Every Time</span><span>Build Relationships</span></div><nav className="footerAreaGuides" aria-labelledby="footerAreaGuidesTitle"><h2 id="footerAreaGuidesTitle">Arizona Area Guides</h2><ul><li><a href="/moving-to-arizona">Phoenix Area Guide</a></li><li><span>Tucson Area Guide</span><small>Coming soon</small></li><li><span>Flagstaff Area Guide</span><small>Coming soon</small></li><li><span>Prescott Area Guide</span><small>Coming soon</small></li></ul></nav><p>© 2026 ADT Realty · Equal Housing Opportunity</p><EqualHousingLogo /></footer>
  </>;
}


