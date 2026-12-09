// Everything the help chat can say about wellbeing: a library of checked self-help cards, each written in our own
// words from ONE named page by a health authority (NHS, WHO, Singapore MOH), with the link. The chat never writes
// advice of its own: AI only helps pick the right card, and anything that sounds like a crisis goes to people.
// Pages were read on 9 Dec 2026. When a source page changes, update the card and the date.

export interface GuideCard {
  id: string;
  title: string;
  /** Short label for the topic chips. */
  chip: string;
  /** Words people might use for this. Matched loosely (see retrieve.ts). */
  keywords: string[];
  /** Whole sentences people might say; they help the second matcher (and the AI voters) pick well. */
  examples: string[];
  intro: string;          // what the pet says first
  steps: string[];
  source: { name: string; url: string };
  next?: string[];        // ids of related cards to offer
}

export const CHECKED_ON = '9 Dec 2026';

export const LIBRARY: GuideCard[] = [
  {
    id: 'breathing', title: 'A calming breathing exercise', chip: 'I feel anxious',
    keywords: ['breathe', 'breathing', 'anxious', 'anxiety', 'nervous', 'calm down', 'tense', 'shaky', 'scared', 'jittery', 'on edge'],
    examples: ['I feel so anxious right now', 'I need to calm down', 'I am really nervous and tense'],
    intro: "Let's slow things down together. This takes a few minutes and you can do it anywhere.",
    steps: [
      'Get comfortable, sitting, standing or lying down. Loosen anything tight.',
      'Breathe in gently through your nose. Some people count from 1 to 5.',
      'Without holding your breath, let it flow out gently through your mouth, counting 1 to 5 again.',
      'Keep going for 3 to 5 minutes. It helps most when you practise it every day.',
    ],
    source: { name: 'NHS: Breathing exercises for stress', url: 'https://www.nhs.uk/mental-health/self-help/guides-tools-and-activities/breathing-exercises-for-stress/' },
    next: ['panic', 'worry'],
  },
  {
    id: 'panic', title: 'During a panic attack', chip: 'My heart is racing',
    keywords: ['panic', 'panic attack', 'heart racing', 'heart pounding', 'cant breathe', 'hyperventilating', 'dizzy', 'chest tight', 'freaking out'],
    examples: ['I think I am having a panic attack', 'my heart is racing and I cannot breathe properly', 'I feel like I am freaking out'],
    intro: "That sounds really frightening. A panic attack feels awful, but it will pass and it can't hurt you.",
    steps: [
      'Stay where you are if you can.',
      'Breathe slowly and deeply.',
      'Remind yourself that it will pass, and that a panic attack is not life-threatening.',
      'Picture a calm, relaxing place.',
      'Later, regular exercise and breathing practice can help prevent more attacks. Cutting down on caffeine and alcohol helps too.',
    ],
    source: { name: 'NHS: Panic disorder', url: 'https://www.nhs.uk/mental-health/conditions/panic-disorder/' },
    next: ['breathing', 'reach-out'],
  },
  {
    id: 'worry', title: 'When worries take over', chip: 'I can’t stop worrying',
    keywords: ['worry', 'worried', 'worrying', 'overthinking', 'racing thoughts', 'what if', 'cant stop thinking', 'ruminating'],
    examples: ['I cannot stop worrying about everything', 'my mind keeps racing with what ifs', 'I am overthinking all the time'],
    intro: "Worrying is part of being human, but it shouldn't run your whole day. Here's a technique many people find useful.",
    steps: [
      'Write your worries down, so they’re out of your head and you can look at them one by one.',
      'Set a short “worry time”, 10 to 15 minutes a day. When a worry pops up, save it for then.',
      'For worries you can do something about, write a simple plan and do the first step.',
      'For worries you can’t control, try to accept them and gently move your focus elsewhere.',
      'When it builds up, use your go-to calmer: a walk, breathing, stretching or mindfulness.',
    ],
    source: { name: 'NHS Every Mind Matters: Tackling your worries', url: 'https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/self-help-cbt-techniques/tackling-your-worries' },
    next: ['breathing', 'sleep'],
  },
  {
    id: 'grounding', title: 'Grounding when emotions feel like a storm', chip: 'Everything feels too much',
    keywords: ['storm', 'spiral', 'spiralling', 'stuck', 'hooked', 'emotional', 'overwhelmed', 'too much', 'falling apart'],
    examples: ['everything feels like too much', 'my emotions are all over the place', 'I feel completely overwhelmed'],
    intro: "When feelings get really strong, grounding helps you steady yourself, like an anchor in a storm.",
    steps: [
      'Slowly push your feet into the floor and notice them there.',
      'Sit up a little, and gently press your hands together.',
      'Look around: notice five things you can see, and a few things you can hear.',
      'Notice your feelings are there, then bring your attention back to what you are doing right now.',
    ],
    source: { name: 'WHO: Doing What Matters in Times of Stress', url: 'https://www.who.int/publications/i/item/9789240003927' },
    next: ['breathing', 'be-kind'],
  },
  {
    id: 'low', title: 'When you’re feeling low', chip: 'I feel sad or low',
    keywords: ['sad', 'down', 'low', 'depressed', 'unhappy', 'empty', 'crying', 'miserable', 'blue', 'no motivation', 'motivation', 'unmotivated', 'hopeless', 'nothing makes me happy', 'happy anymore', 'no joy', 'dont enjoy'],
    examples: ['I have been feeling really down lately', 'I feel sad all the time', 'I have no motivation to do anything'],
    intro: "I'm sorry you're feeling this way. Low moods are common and often lift, and there are small things that help.",
    steps: [
      'Talk about how you feel with someone: a friend, family member or a counsellor.',
      'Set small goals you can reach, instead of taking on too much at once.',
      'Move your body a little each day. Exercise can lift your mood and help you sleep.',
      'Eat regular meals to keep your energy steady.',
      'Avoid alcohol or other substances to cope; they can make low moods worse.',
      'If the low mood lasts more than 2 weeks, or you’re struggling to cope, talk to a doctor or counsellor.',
    ],
    source: { name: 'NHS: Low mood, sadness and depression', url: 'https://www.nhs.uk/mental-health/feelings-symptoms-behaviours/feelings-and-symptoms/low-mood-sadness-depression/' },
    next: ['reach-out', 'be-kind'],
  },
  {
    id: 'lonely', title: 'When you feel lonely', chip: 'I feel lonely',
    keywords: ['lonely', 'loneliness', 'alone', 'isolated', 'no friends', 'left out', 'nobody', 'by myself', 'disconnected', 'no one to talk', 'except me', 'without me', 'no one texts', 'nobody texts', 'have anyone', 'invisible'],
    examples: ['I feel so lonely these days', 'I have no one to talk to', 'I always feel left out', 'I feel isolated and alone even around people', 'everyone has plans without me', 'I have no friends at school'],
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
    id: 'grief', title: 'Coping with grief and loss', chip: 'I lost someone',
    keywords: ['grief', 'grieving', 'my loss', 'a loss', 'lost someone', 'losing someone', 'lost my', 'passed away', 'died', 'death', 'funeral', 'bereavement', 'miss them', 'breakup', 'broke up'],
    examples: ['my grandma passed away', 'I am grieving and I cannot cope', 'I just broke up and I miss them so much'],
    intro: "I'm so sorry. Grief can come in waves, and there's no right way to feel. Be gentle with yourself.",
    steps: [
      'Talk about your feelings with someone you trust, or a counsellor.',
      'Peer support can help: people who’ve been through a loss sharing what helped them.',
      'Keep up small routines: regular meals, a little exercise and sleep help you get through the days.',
      'Set small, achievable goals. You don’t have to do everything at once.',
      'Remember you’re not alone. Most people feel grief after a loss, and support is available.',
    ],
    source: { name: 'NHS: Grief after bereavement or loss', url: 'https://www.nhs.uk/mental-health/feelings-symptoms-behaviours/feelings-and-symptoms/grief-bereavement-loss/' },
    next: ['reach-out', 'low'],
  },
  {
    id: 'anger', title: 'When anger builds up', chip: 'I feel so angry',
    keywords: ['angry', 'anger', 'furious', 'mad', 'rage', 'irritated', 'annoyed', 'frustrated', 'snapped', 'lose my temper', 'losing my temper', 'temper', 'shouted', 'shouting', 'yelled', 'yelling'],
    examples: ['I am so angry I could explode', 'I keep snapping at people', 'I lose my temper easily'],
    intro: "Anger is a normal feeling. It's what we do with it that matters. Here's what helps many people.",
    steps: [
      'Pause before you react: count to 10 and breathe slowly.',
      'Notice early signs of anger in your body, so you can calm down sooner.',
      'Talk about what’s bothering you with someone not involved, like a friend or a counsellor.',
      'Burn off the energy with exercise: a walk, a run, a swim or yoga.',
      'Set small goals, and try not to dwell on what you can’t change.',
    ],
    source: { name: 'NHS: Get help with anger', url: 'https://www.nhs.uk/mental-health/feelings-symptoms-behaviours/feelings-and-symptoms/anger/' },
    next: ['breathing', 'grounding'],
  },
  {
    id: 'sleep', title: 'Sleeping better', chip: 'I can’t sleep',
    keywords: ['sleep', 'slept', 'cant sleep', 'insomnia', 'awake', 'night', 'bed', 'exhausted', 'rest', 'wake up'],
    examples: ['I cannot fall asleep at night', 'I keep waking up at 3am', 'I am exhausted but cannot sleep'],
    intro: "Small changes to your routine can make a real difference to sleep. Try one or two of these.",
    steps: [
      'Go to bed and get up at similar times each day.',
      'Put phones and screens away for about an hour before bed.',
      'Wind down with something calm: reading, or a breathing exercise.',
      'If worries keep you up, write them down or talk them through with someone you trust.',
      "If you can't sleep, try not to force it. Rest comfortably and let sleep come.",
    ],
    source: { name: 'NHS Every Mind Matters: How to fall asleep faster and sleep better', url: 'https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/how-to-fall-asleep-faster-and-sleep-better/' },
    next: ['worry', 'breathing'],
  },
  {
    id: 'stress', title: 'When stress piles up', chip: 'I’m so stressed',
    keywords: ['stress', 'stressed', 'stressful', 'busy', 'pressure', 'too much to do', 'deadline', 'deadlines', 'burnout', 'burnt out', 'workload', 'overworked'],
    examples: ['I am so stressed with work', 'there is too much to do and not enough time', 'I feel burnt out'],
    intro: "Pressure piles up fast. You can't always remove the cause, but you can take some control back.",
    steps: [
      'Be active. It won’t make stress disappear, but it clears your head.',
      'Take control: pick one thing you can do something about, and start there.',
      'Connect with people. Talking it through with a friend can help you see solutions.',
      'Make some “me time” for things you enjoy, and work smarter by doing what matters most first.',
      'Accept what you can’t change, and at the end of the day write down 3 things that went well.',
    ],
    source: { name: 'NHS: 10 stress busters', url: 'https://www.nhs.uk/mental-health/self-help/guides-tools-and-activities/tips-to-reduce-stress/' },
    next: ['breathing', 'sleep'],
  },
  {
    id: 'exams', title: 'Exam and study stress', chip: 'Exams are stressing me',
    keywords: ['exam', 'exams', 'test', 'study', 'studying', 'revision', 'revise', 'school', 'grades', 'my results', 'waiting for my results', 'assignment', 'finals', 'fail', 'failed', 'focus on', 'concentrate', 'o levels', 'a levels', 'n levels', 'psle', 'mid terms', 'midterms'],
    examples: ['my exams are next week and I am panicking', 'I cannot focus on studying', 'I am scared of my results'],
    intro: "Exam stress is really common. Being prepared, and looking after yourself, both help.",
    steps: [
      'Make a realistic timetable: small chunks, a few hours a day, mixing subjects.',
      'Take short breaks, and reward yourself after each session.',
      'Practise with past papers under timed conditions.',
      'Keep moving: physical activity helps with stress and sleep.',
      'If you panic in the exam, breathe in for 4, hold for 2, and breathe out for 7.',
      'Talk to someone you trust if it’s getting too much.',
    ],
    source: { name: 'NHS: Tips on preparing for exams', url: 'https://www.nhs.uk/mental-health/children-and-young-adults/help-for-teenagers-young-adults-and-students/tips-on-preparing-for-exams/' },
    next: ['breathing', 'sleep'],
  },
  {
    id: 'be-kind', title: 'Being kind to yourself', chip: 'I’m being hard on myself',
    keywords: ['hate myself', 'useless', 'failure', 'stupid', 'not good enough', 'blame', 'guilty', 'ashamed', 'self critical', 'hard on myself', 'mistake', 'worthless'],
    examples: ['I feel like such a failure', 'I am never good enough', 'I keep blaming myself'],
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
    id: 'reach-out', title: 'Talking to someone about how you feel', chip: 'I want to talk to someone',
    keywords: ['talk', 'talk to someone', 'tell someone', 'reach out', 'open up', 'nobody understands', 'how do i tell', 'support'],
    examples: ['how do I tell my friend I am not okay', 'I want to talk to someone but I do not know how', 'I need someone to listen'],
    intro: "Talking to someone is one of the most helpful things you can do. It's okay to start small.",
    steps: [
      'Write down a few people you trust. It doesn’t have to be your closest friend.',
      'Jot down what you want to say. You don’t have to share everything at once.',
      'Start simply, like “I haven’t been feeling great and need someone to talk to.”',
      'Say whether you want advice, support, or just someone to listen.',
      'If talking face to face feels hard, call them as your pet. They see your expressions, not your face.',
      'If someone can’t help, it isn’t a rejection. Try someone else, or a helpline.',
    ],
    source: { name: 'NHS Every Mind Matters: How to talk about your mental health', url: 'https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/how-to-talk-about-your-mental-health' },
    next: ['sg-help', 'lonely'],
  },
  {
    id: 'help-friend', title: 'Helping a friend who’s struggling', chip: 'My friend is struggling',
    keywords: ['help my', 'support my', 'worried about my', 'my friend is', 'my friend seems', 'my friend has', 'friend is struggling', 'someone i know', 'help someone', 'support someone', 'going through a hard time', 'how do i help', 'has been really sad', 'seems depressed', 'is struggling'],
    examples: ['my friend has been really down, how can I help', 'I am worried about my sister', 'how do I support someone who is struggling', 'my mum has been really sad and quiet lately', 'my dad seems depressed'],
    intro: "It's kind of you to look out for them. You don't need perfect words; showing up matters most.",
    steps: [
      'Open gently: tell them you’ve noticed and you’re worried, because you care.',
      'Ask open questions and listen without judging. Don’t push them to talk before they’re ready.',
      'Keep doing normal things together, so they don’t feel cut off.',
      'Offer practical help, and ask what would actually help.',
      'Encourage, but don’t force, professional help. Share mindline 1771 with them.',
      'Look after yourself too. If they’re not safe right now, get urgent help.',
    ],
    source: { name: 'NHS Every Mind Matters: Helping others', url: 'https://www.nhs.uk/every-mind-matters/supporting-others/helping-others/' },
    next: ['sg-help', 'reach-out'],
  },
  {
    id: 'sg-help', title: 'Where to get help in Singapore', chip: 'Who can I call?',
    keywords: ['helpline', 'hotline', 'counsellor', 'counselor', 'therapist', 'psychologist', 'professional help', 'who can i call', 'number', 'mindline', 'imh', 'see a doctor', 'a therapist', 'a counsellor', 'a counselor', 'a psychologist', 'a psychiatrist'],
    examples: ['who can I call for help', 'I want to see a counsellor', 'where can I get professional help in Singapore'],
    intro: "You don't have to go through this alone. These are free and available any time.",
    steps: [
      'national mindline 1771: call 1771, WhatsApp 6669 1771, or web chat at mindline.sg. 24/7, with trained counsellors.',
      'Samaritans of Singapore (SOS): call 1767, any time, if you’re in crisis or feel you can’t keep yourself safe.',
      'mindline.sg has self-help tools and can point you to community support near you.',
      'In an emergency, call 995 or go to the nearest hospital emergency department.',
    ],
    source: { name: 'Singapore Ministry of Health: Mental health services', url: 'https://www.moh.gov.sg/seeking-healthcare/find-a-facility-or-service/mental-health-services/' },
    next: ['reach-out'],
  },
];

export const byId = (id: string) => LIBRARY.find(c => c.id === id);
/** Topics offered as chips, in this order. */
export const TOPICS = ['lonely', 'low', 'breathing', 'worry', 'stress', 'sleep', 'exams', 'grief', 'anger', 'help-friend', 'reach-out', 'sg-help'];
