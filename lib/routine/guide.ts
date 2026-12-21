/** Editorial practice guide. Methods are proposals; sources are separately labelled. */
export interface PracticeMethod {
  id: string;
  title: string;
  evidence: string;
  steps: string[];
  limits: string;
  sources: { title: string; url: string; status: string }[];
}
const pubmed = (id: string) => `https://pubmed.ncbi.nlm.nih.gov/${id}/`;
export const METHODS: PracticeMethod[] = [
  {
    id: "daylight", title: "Daylight and evening light", evidence: "Expert consensus · circadian physiology",
    steps: ["When practical, spend some daytime outdoors without looking directly at the sun. Use ordinary eye and skin protection.", "Keep evening light comfortable and lower before sleep. Exact minutes are not prescribed here."],
    limits: "Light affects circadian timing, but effects depend on intensity, timing, prior exposure and individual differences. The morning checklist is a practical adaptation, not proof of a special sunrise dose or a treatment for depression.",
    sources: [{ title: "Brown et al. (2022): light-exposure recommendations", url: "https://doi.org/10.1371/journal.pbio.3001571", status: "Published peer-reviewed expert consensus" }],
  },
  {
    id: "sleep", title: "Protect sleep opportunity", evidence: "Professional consensus · general adult health",
    steps: ["Allow adequate time for sleep and a reasonably regular schedule. Do not shorten sleep to fit more practices.", "Most adults need at least seven hours regularly; individual needs vary. Prepare tomorrow briefly, then wind down."],
    limits: "Duration is only part of healthy sleep. Persistent sleep difficulties merit appropriate clinical assessment. The reflection sequence is our planning proposal, not a proven sleep treatment.",
    sources: [{ title: "Watson et al. (2015): AASM/SRS adult sleep consensus", url: pubmed("25979105"), status: "Published professional consensus statement" }],
  },
  {
    id: "meditation", title: "Focused meditation", evidence: "Moderate · structured programs",
    steps: ["Sit comfortably on a chair. Let breathing stay natural; choose breath, sounds or contact with the chair as your anchor.", "Notice when attention wanders. Gently return, without judging the thought or yourself. Start with 5 minutes."],
    limits: "Evidence concerns structured programs and modest average symptom benefits, not this exact short practice. An empty mind is not the goal. Reduce or stop if distress, sleep or functioning worsen.",
    sources: [{ title: "Goyal et al. (2014): meditation programs, systematic review", url: pubmed("24395196"), status: "Published peer-reviewed review" }, { title: "Farias et al. (2020): meditation adverse events", url: pubmed("32820538"), status: "Published peer-reviewed systematic review" }],
  },
  {
    id: "breathing", title: "Gentle breathing", evidence: "Promising · protocol-specific",
    steps: ["Sit safely. Breathe quietly and comfortably for 1–2 minutes. If easy, let the exhale be a little longer. Keep breaths unforced.", "Stop if dizzy, breathless or distressed. Then return to ordinary breathing and one useful action."],
    limits: "This is a gentle adaptation, not the tested cyclic-sighing protocol. Balban's trial used five minutes daily for a month. Small samples and self-report limit generalization. Avoid hyperventilation, forced deep breaths and breath holds; breathing exercises do not replace airway treatment.",
    sources: [{ title: "Balban et al. (2023): structured respiration randomized study", url: pubmed("36630953"), status: "Published peer-reviewed study" }],
  },
  {
    id: "shikantaza", title: "Shikantaza · just sitting", evidence: "Traditional · limited direct clinical evidence",
    steps: ["Sit upright on a chair or cushion, eyes softly open and lowered. Breathe naturally. Begin with 5 minutes.", "Sit alertly without choosing a special object, chasing experience or suppressing thoughts. When caught in thought, return to sitting and posture. Learn more with a qualified Soto Zen teacher."],
    limits: "A Soto Zen religious practice, not simply a productivity method. Clinical findings for other meditation programs cannot automatically be assigned to shikantaza. The posture below follows traditional instruction; the brief duration is our starting proposal.",
    sources: [{ title: "Soto Zen: how to do zazen", url: "https://www.sotozen.com/eng/zazen/howto/", status: "Official religious instruction; not an efficacy trial" }, { title: "Soto Zen North America: practice", url: "https://sotozen.us/practice/", status: "Religious instruction; not peer-reviewed clinical evidence" }],
  },
  {
    id: "silence", title: "Silence", evidence: "Reflective option · insufficient standalone evidence",
    steps: ["Spend 3–5 minutes without phone, audio or reading. Notice ordinary sounds and your surroundings.", "If silence intensifies rumination, use an external sensory anchor, take a walk or stop."],
    limits: "Silence is a setting, not a proven standalone treatment. These steps are a practical proposal; no specific clinical efficacy claim is made.", sources: [],
  },
  {
    id: "prayer", title: "Prayer · optional", evidence: "Spiritual practice · no clinical efficacy claim",
    steps: ["Arrive quietly. Give thanks, name concerns honestly, pray for others and ask for guidance in your own tradition.", "Consider one compassionate action, then allow a short silence. Start with 3–5 minutes if useful."],
    limits: "A proposed spiritual structure, not a clinically validated protocol. Religious-health associations do not establish that prayer causes improvement or verify theological claims. Thoughts and feelings need not be treated as divine messages.", sources: [],
  },
  {
    id: "self-talk", title: "Realistic self-talk · mirror optional", evidence: "Some support · mirror element unproven",
    steps: ["For 30–60 seconds, use your name: ‘This is difficult. What is the next reasonable action?’ Answer concretely, then act.", "Use a mirror only if helpful. Avoid appearance scrutiny, forced positivity and grand claims about yourself."],
    limits: "Laboratory work supports some forms of distanced self-talk, not a daily mirror ritual. Positive self-statements can worsen feelings for some people with low self-esteem. The script and duration are proposals.",
    sources: [{ title: "Kross et al. (2014): self-talk as a regulatory mechanism", url: pubmed("24467424"), status: "Published peer-reviewed experiments" }, { title: "Wood et al. (2009): positive self-statements", url: pubmed("19493324"), status: "Published peer-reviewed experiments" }],
  },
  {
    id: "exercise", title: "Walking and strength", evidence: "Strong general health support · outcome-specific",
    steps: ["Start with a manageable walk. Increase gradually; no fixed daily dose is required by this checklist.", "General adult guidance is 150 minutes of moderate activity weekly plus strength on two days, adjusted to health and ability. Strength can include supported sit-to-stand, hinge, push, pull and carry with controlled movement and recovery."],
    limits: "Exact loads need your current health and capacity. Begin below your limit. Exercise can help depressive symptoms; this does not establish a theory of consciousness. Trial bias, adherence and individual differences matter. Daily movement can include recovery, not hard training every day.",
    sources: [{ title: "WHO (2020): physical activity and sedentary behaviour guidelines", url: "https://www.who.int/publications/i/item/9789240015128", status: "Evidence-based public-health guideline; not an individual prescription" }, { title: "Noetel et al. (2024): exercise for depression", url: "https://www.bmj.com/content/384/bmj-2023-075847", status: "Published peer-reviewed systematic review/network meta-analysis" }],
  },
  {
    id: "compassion", title: "Compassion in action", evidence: "Promising · limited study scope",
    steps: ["Notice suffering without dismissing it. Offer a realistic kind response to yourself or someone else.", "Choose one helpful action while keeping appropriate boundaries."],
    limits: "Training studies do not prove a universal spiritual mechanism or guarantee mood improvement. Compassion is not a duty to self-sacrifice. This short adaptation is a proposal.",
    sources: [{ title: "Weng et al. (2013): compassion training and altruism", url: pubmed("23696200"), status: "Published peer-reviewed study" }],
  },
  {
    id: "reappraisal", title: "Reappraisal", evidence: "Supported strategy · context-dependent",
    steps: ["Write the observable facts, your interpretation and another plausible interpretation.", "Choose a useful next action. Do not explain away genuine danger or an unmet need."],
    limits: "Emotion-regulation effects depend on the strategy and context. This worksheet is a practical adaptation, not a guaranteed treatment.",
    sources: [{ title: "Webb et al. (2012): emotion-regulation strategies", url: pubmed("22582737"), status: "Published peer-reviewed meta-analysis" }],
  },
];
export const ROUTINE_STEPS = [
  { id: "morning", period: "Morning", title: "Daylight and one next action", methodIds: ["daylight", "reappraisal", "self-talk"], description: "Step outdoors for daylight without looking at the sun. Choose one important, reasonable action. Timing and duration here are flexible planning choices." },
  { id: "move", period: "During the day", title: "Move at a suitable level", methodIds: ["exercise"], description: "Take a manageable walk or follow a suitable exercise/recovery plan. Start below your limit and progress gradually." },
  { id: "sit", period: "During the day", title: "Choose one sitting practice", methodIds: ["meditation", "shikantaza", "prayer", "silence"], description: "Choose focused meditation, shikantaza, prayer or quiet reflection. Start with five minutes or less. These options have different evidence and meanings; you do not need to do them all." },
  { id: "breathe", period: "During the day", title: "Optional gentle breathing", methodIds: ["breathing"], description: "If useful, sit and breathe quietly for 1–2 minutes, then return to one useful action. Leave unchecked when unnecessary." },
  { id: "connect", period: "During the day", title: "Connect or act with care", methodIds: ["compassion"], description: "Have a meaningful conversation or do one act of care with boundaries." },
  { id: "evening", period: "Evening", title: "Reflect and prepare for sleep", methodIds: ["sleep", "reappraisal", "prayer"], description: "Briefly note what helped, what was difficult and one next action. Prepare tomorrow and protect adequate sleep. This sequence is a practical proposal, not a validated treatment." },
] as const;
export const ROUTINE_TAG = "daily-practice-v1:";
