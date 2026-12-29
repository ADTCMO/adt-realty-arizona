// No-cost grounded replies keyed to the original, unmodified ADT playbook rules.
// These are education, never an authorization to send, book, collect or value a property.
(function(root){
const answers={
'D2-01':'Time on market alone does not justify a specific discount. Compare recent similar closed sales, current competition, condition and price history before deciding what offer makes sense.',
'D2-02':'A lender’s approval is a ceiling, not a target. Start with a comfortable monthly budget including tax, insurance, HOA, maintenance and reserves. Would you like to use the private payment calculator?',
'D2-03':'Your neighbor’s sale is useful evidence, not a guaranteed price. Compare recent similar homes, condition and the competition buyers see today. The market may be different now.',
'D2-04':'You can buy directly from a builder, but their representative works for the builder. An independent agent can explain the contract, costs and options before you commit.',
'D2-05':'Builder incentives can be attractive. Compare the complete loan estimates, including rate, APR, points, credits, and conditions, rather than assuming the advertised incentive is the best option.',
'D2-06':'Improvement cost does not automatically add the same amount to market value. Updates may improve appeal; recent like-for-like sales and current market conditions determine how much buyers may pay.',
'D2-07':'A seller receives the purchase proceeds either way. Cash can reduce financing and appraisal risks, but compare net, proof of funds, financing strength, contingencies and timing before choosing an offer.',
'D2-08':'Preapproval helps you know your budget and makes it easier to act when the right home comes along. Requirements for submitting an offer depend on the seller and actual terms.',
'D2-09':'A new home can still have hidden defects. An independent inspection can help you identify issues and understand what the builder needs to address.',
'D2-10':'A buyer repair request is a negotiation, not an automatic obligation. Review the inspection, contract, deadlines and disclosures, then discuss repairs, a credit or another solution with your agent.',
'D2-11':'Seller-paid closing costs can make an offer attractive, but compare the actual net proceeds, demand, competition and the lender’s rules. You don’t have to agree to a particular concession without weighing its terms.',
'D2-12':'Selling as-is may be reasonable if repair funds are limited. Pricing should reflect condition, required disclosures still apply, and financing or inspection terms may affect the offers you receive.',
'D2-13':'A low appraisal does not automatically change the price. Depending on the signed appraisal and financing terms, the parties may renegotiate or have other options; an agent should review the actual deadlines and contract.',
'D2-14':'Eligible VA borrowers may qualify for zero-down financing, though other costs can apply. ADT’s Community Heroes program may help eligible buyers with closing costs; verify the lender and program terms.',
'D2-15':'A website showing request may connect you with the listing agent or another participating agent. Ask who you would meet and whom that person represents before the tour.',
'D2-16':'A buyer agreement can be negotiated for a particular property or short duration. Ask about services, exclusivity, term and compensation before signing, and respect existing representation.',
'D2-17':'Discuss the three Ps with your current agent: promotion, presentation and price. Ask about MLS and Zillow views, showing feedback, competing listings, photos and what changes may generate more interest.',
'D2-18':'Review HOA covenants, restrictions, dues and assessments early. The actual contract and disclosures determine deadlines; ask your agent about restrictions that affect your plans.',
'D2-19':'Many owners successfully sell themselves. Compare likely net proceeds, marketing exposure, negotiation, time and risk with and without an agent. Compensation is negotiable.',
'D2-20':'Several months out can be a useful planning window. Monitor neighborhood sales and prioritize practical prep, without spending on upgrades that may not help. No obligation to sign or schedule anything.',
'D3-01':'A sight-unseen CMA is a starting point. Ask the agent why each comparable was selected and how pool, condition, upgrades and location were considered; a physical visit may refine the range.',
'D3-02':'Before touring with a buyer’s agent, a written buyer agreement is required. Browsing online and attending an independent open house do not require it. An agreement can be limited to one property or a short time.',
'D3-03':'ACE can help narrow a home search and explain tradeoffs without requiring contact details. A local agent can answer property-specific questions, navigate the contract and arrange a viewing when you choose.',
'D3-04':'You should be able to choose the communication you want. This conversation does not enroll you in alerts, calls, texts or campaigns, and you can continue browsing without registering.',
'D3-05':'Selling on your own can make sense for some owners. Compare the fee against realistic net, marketing reach, effort, negotiation and transaction risk. Agent fees are negotiable.',
'D3-06':'Compare the evidence behind both estimates rather than trusting the higher number. Look at relevant closed sales, current competing homes and condition, and agree what feedback will trigger a pricing review.',
'D3-07':'Communication matters. Ask your agent what you can expect to hear about views, inquiries, showings, feedback and market changes, and how to contact them between updates.',
'D3-08':'Six months is useful planning time. Track neighborhood sales, prepare documents and prioritize cost-effective repairs or staging. You can explore options without signing or scheduling anything now.',
'D3-09':'If you have an agent, respect that relationship and any signed agreement. ACE is another way to explore information, but your existing agent is the best source for questions about your specific transaction.',
'D3-10':'ACE’s guidance draws on ADT Arizona broker experience, but no assistant knows everything. For property-specific or legal questions that need verification, an expert agent can help. There’s no obligation.',
'D3-11':'Compare your comfortable payment, cash needed and time horizon now versus waiting. Seller concessions may help in some transactions, but neither future rates nor prices are guaranteed.',
'D3-12':'General questions and home search do not require registration or personal contact details. Use the ADT Realty contact page only if you choose to share them. Please don’t enter sensitive information in chat.',
'D3-13':'Absolutely. Explore and ask questions at your own pace. Information without obligation; an agent is available only if you choose to contact one.',
'D3-14':'An automated estimate is a preliminary range, not an appraisal. Use ADT Realty’s home-value section for an estimate, without a sales pitch or a commitment to list.',
'D3-15':'A range reflects uncertainty about the home’s condition, unique features and recent comparables. Better property information can refine it, but a precise number is not a guarantee.',
'D3-16':'You can explore first. Preapproval helps you understand a realistic budget and be ready for an offer if you find the right home; it is not the same as a requirement to browse.',
'D3-17':'An inspection may have helped you avoid a costly surprise. Separate major concerns from maintenance, seek expert advice, and evaluate whether to negotiate, investigate further or walk away under your contract.',
'D3-18':'Once escrow opens, your agent helps track deadlines, inspection, appraisal, lender/title paperwork, decisions and final walkthrough. Ask how progress and upcoming deadlines will be communicated.',
'D3-19':'Requested listing alerts should be separate from broader marketing. This conversation does not enroll you in a campaign or send an email.',
'D3-20':'A local agent can pick up where you left off if you choose to share relevant details. This conversation has not sent or booked anything; you can contact ADT Realty when you’re ready.'
};
function reply(t){
 if(/\b(?:politic|sports|football|baseball)\w*\b/i.test(t)&&!/real estate|home|buy|sell|agent/i.test(t))return 'I leave politics and sports to the experts. Real estate is my turf. What can I help you with there?';
 if(/\b(?:join ADT|recruit|become (?:an )?ADT agent|work (?:at|with) ADT)\b/i.test(t))return 'ADT Realty is focused on agent support, marketing, technology, training and client service. Would you like to explore the brokerage opportunity or ask about specific benefits?';
 if(/\b(?:process|steps|what happens|how (?:does|do))\b/i.test(t)&&/\b(?:after (?:an |the |i |we |you )?(?:accepted? |accepting |accept an |accept the )?offer|offer is accepted|in escrow|escrow|under contract)\b/i.test(t))return 'After a seller accepts an offer, the parties open escrow and follow the contract’s deadlines. Inspection, appraisal, financing and title work occur before final walkthrough, signing, funding and recording. Your agent coordinates the next decisions and timing.';
 if(/\b(?:process|steps|what happens|how (?:does|do))\b/i.test(t)&&/\b(?:listing agreement|list(?:ing)? (?:my|a|the|your) (?:home|house)|sell(?:ing)? (?:a|my|your) home)\b/i.test(t))return 'Start with the home’s condition and pricing strategy, then review the listing agreement, disclosures and preparation. Photos and listing information are prepared, the home is marketed, then showings and offers are reviewed. After an accepted offer, escrow begins.';
 const ids=[...(root.ACE_DAY3_PLAYBOOK?.likelyTopics(t)||[]),...(root.ACE_DAY2_PLAYBOOK?.likelyTopics(t)||[])];
 if(!(root.ACE_DAY3_PLAYBOOK?.wantsEducation(t)||root.ACE_DAY2_PLAYBOOK?.wantsEducation(t)))return '';
 return ids.map(id=>answers[id]).find(Boolean)||'';
}
root.ACE_PUBLIC_ANSWERS={reply,answers};
})(globalThis);
