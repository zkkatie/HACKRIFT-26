// The guide's whole knowledge: a small library of vetted self-help techniques, each with its source.
// The guide never writes free text about mental health. It only picks one of these cards and shows where
// it comes from, so its advice can't be made up. Text is written in our own words from the cited pages.

export interface GuideCard {
  id: string;
  title: string;
  /** Words people might use for this. Matched loosely (see retrieve.ts). */
  keywords: string[];
  intro: string;          // what the pet says first
  steps: string[];
  source: { name: string; url: string };
  next?: string[];        // ids of related cards to offer
}

export const LIBRARY: GuideCard[] = [
  {
    id: 'breathing', title: 'A calming breathing exercise',
    keywords: ['breathe', 'breathing', 'panic', 'anxious', 'anxiety', 'nervous', 'heart racing', 'calm down', 'tense', 'stressed', 'stress', 'shaky', 'overwhelmed', 'scared', 'worried'],
    intro: "Let's slow things down together. This takes a few minutes and you can do it anywhere.",
    steps: [
      'Get comfortable, sitting, standing or lying down. Loosen anything tight.',
      'Breathe in gently through your nose. Some people count from 1 to 5.',
      'Without holding your breath, let it flow out gently through your mouth, counting 1 to 5 again.',
      'Keep going for 3 to 5 minutes. It helps most when you practise it every day.',
    ],
    source: { name: 'NHS: Breathing exercises for stress', url: 'https://www.nhs.uk/mental-health/self-help/guides-tools-and-activities/breathing-exercises-for-stress/' },
    next: ['grounding', 'reach-out'],
  },
  {
    id: 'grounding', title: 'Grounding when emotions feel like a storm',
    keywords: ['storm', 'spiral', 'spiralling', 'overthinking', 'racing thoughts', 'cant focus', 'distracted', 'stuck', 'hooked', 'upset', 'angry', 'emotional', 'overwhelmed', 'too much'],
    intro: "When feelings get really strong, grounding helps you steady yourself, like an anchor in a storm.",
    steps: [
      'Slowly push your feet into the floor and notice them there.',
      'Sit up a little, and gently press your hands together.',
      'Look around: notice five things you can see, and a few things you can hear.',
      'Notice your feelings are there, then bring your attention back to what you are doing right now.',
    ],
    source: { name: "WHO: Doing What Matters in Times of Stress", url: 'https://www.who.int/publications/i/item/9789240003927' },
    next: ['breathing', 'be-kind'],
  },
  {
    id: 'lonely', title: 'When you feel lonely',
    keywords: ['lonely', 'loneliness', 'alone', 'isolated', 'no friends', 'left out', 'nobody', 'by myself', 'miss', 'disconnected', 'nobody to talk'],
    intro: "Feeling lonely is really common, and it isn't your fault. It can pass. Here are some small things that help many people.",
    steps: [
      'Tell someone how you feel: a friend, family member, or a counsellor.',
      'Try a group or class around something you enjoy, so you meet people who share it.',
      'Spend a little time outside, or volunteer: helping others can help you feel connected.',
      "Go easy on comparing yourself on social media. People mostly post their best moments.",
    ],
    source: { name: 'NHS: Feeling lonely', url: 'https://www.nhs.uk/mental-health/feelings-symptoms-behaviours/feelings-and-symptoms/feeling-lonely/' },
    next: ['reach-out', 'be-kind'],
  },
  {
    id: 'sleep', title: 'Sleeping better',
    keywords: ['sleep', 'cant sleep', 'insomnia', 'tired', 'awake', 'night', 'bed', 'exhausted', 'rest', 'wake up'],
    intro: "Small changes to your routine can make a real difference to sleep. Try one or two of these.",
    steps: [
      'Go to bed and get up at similar times each day.',
      'Put phones and screens away for about an hour before bed.',
      'Wind down with something calm: reading, or a breathing exercise.',
      'If worries keep you up, write them down or talk them through with someone you trust.',
      "If you can't sleep, try not to force it. Rest comfortably and let sleep come.",
    ],
    source: { name: 'NHS Every Mind Matters: How to fall asleep faster and sleep better', url: 'https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/how-to-fall-asleep-faster-and-sleep-better/' },
    next: ['breathing'],
  },
  {
    id: 'reach-out', title: 'Reaching out to someone',
    keywords: ['talk', 'talk to someone', 'friend', 'help', 'support', 'counsellor', 'counselor', 'therapist', 'tell someone', 'reach out', 'call', 'nobody understands'],
    intro: "Talking to someone is one of the most helpful things you can do. It's okay to start small.",
    steps: [
      'Pick one person who feels safe: a friend, family member, teacher or counsellor.',
      'You can start with something simple, like "Can we talk? I have not been feeling great."',
      "If talking face to face feels hard, call them from Mirrorpet as your avatar. They'll see your expressions, not your face.",
      'You can also talk to trained people any time on a helpline (see Reach out).',
    ],
    source: { name: 'NHS: Feeling lonely (talking about your feelings)', url: 'https://www.nhs.uk/mental-health/feelings-symptoms-behaviours/feelings-and-symptoms/feeling-lonely/' },
    next: ['lonely'],
  },
  {
    id: 'be-kind', title: 'Being kind to yourself',
    keywords: ['hate myself', 'useless', 'failure', 'stupid', 'not good enough', 'blame', 'guilty', 'ashamed', 'self critical', 'hard on myself', 'mistake', 'sad', 'down', 'low'],
    intro: "When things are hard, the voice in our head can get very harsh. Let's try being a little kinder to you.",
    steps: [
      'Notice the unkind thought, and name it: "I am having the thought that I am not good enough."',
      'Put a hand on your chest or arm, gently, as if comforting a friend.',
      'Ask: what would I say to a friend who felt like this? Say that to yourself.',
      'Then pick one small, kind thing to do for yourself today.',
    ],
    source: { name: 'WHO: Doing What Matters in Times of Stress (being kind)', url: 'https://www.who.int/publications/i/item/9789240003927' },
    next: ['grounding', 'reach-out'],
  },
  {
    id: 'stress', title: 'When there is too much to do',
    keywords: ['exam', 'exams', 'study', 'school', 'work', 'deadline', 'busy', 'pressure', 'too much to do', 'assignment', 'job', 'stress', 'stressed'],
    intro: "Pressure piles up fast. Breaking it down and looking after yourself can help a lot.",
    steps: [
      'Write down everything on your mind, then pick just one small next step.',
      'Take short breaks and move your body a little, even a short walk.',
      'Keep up the basics: water, food and sleep make stress easier to handle.',
      'Tell someone how you are doing. You do not have to carry it alone.',
    ],
    source: { name: 'NHS: 10 stress busters', url: 'https://www.nhs.uk/conditions/stress-anxiety-depression/ways-relieve-stress/' },
    next: ['breathing', 'sleep'],
  },
];

export const byId = (id: string) => LIBRARY.find(c => c.id === id);
export const TOPICS = ['breathing', 'lonely', 'sleep', 'stress', 'reach-out', 'be-kind'];
