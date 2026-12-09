// How people actually phrase things. The help chat is "trained" on this: every line must reach the right card
// (or, at worst, an honest "not sure"), and never a wrong one. Run: npx vitest run src/guide/eval.
export const EVAL: [string, string][] = [
  // lonely
  ['i feel so alone', 'lonely'], ['nobody ever texts me', 'lonely'], ['i have no friends at my new school', 'lonely'],
  ['everyone has plans except me', 'lonely'], ['i live alone and the days are so quiet', 'lonely'], ['i feel isolated at work', 'lonely'],
  // low
  ['i feel empty inside', 'low'], ['i have been crying a lot', 'low'], ['nothing makes me happy anymore', 'low'],
  ['i feel really down today', 'low'], ['i have zero motivation', 'low'], ['i feel sad and tired all the time', 'low'],
  // anxious / breathing
  ['i am so nervous about tomorrow', 'breathing'], ['i feel tense and on edge', 'breathing'], ['i need to calm down', 'breathing'],
  // panic
  ['my chest is tight and i cant breathe', 'panic'], ['i think im having a panic attack', 'panic'], ['my heart is pounding so fast', 'panic'],
  // worry
  ['i keep overthinking everything', 'worry'], ['my mind wont stop racing', 'worry'], ['i worry about everything all the time', 'worry'],
  // grounding
  ['everything is too much right now', 'grounding'], ['i feel overwhelmed by everything', 'grounding'],
  // grief
  ['my dog died yesterday', 'grief'], ['i miss my grandpa who passed away', 'grief'], ['my girlfriend broke up with me', 'grief'],
  ['how do i cope with losing someone', 'grief'],
  // anger
  ['i am so angry at my parents', 'anger'], ['i keep losing my temper', 'anger'], ['i get frustrated and snap at people', 'anger'],
  // sleep
  ['i cant fall asleep', 'sleep'], ['i keep waking up in the middle of the night', 'sleep'], ['i am exhausted but i cannot sleep', 'sleep'],
  ['insomnia is killing me', 'sleep'],
  // stress
  ['work is so stressful', 'stress'], ['i have too much to do', 'stress'], ['i feel burnt out from my job', 'stress'],
  ['so much pressure lately', 'stress'],
  // exams
  ['my exams are next week', 'exams'], ['i am scared i will fail my test', 'exams'], ['i cant focus on revision', 'exams'],
  ['waiting for my results is stressing me out', 'exams'],
  // be kind
  ['i hate myself', 'be-kind'], ['i feel like a failure', 'be-kind'], ['i am not good enough', 'be-kind'], ['i keep blaming myself', 'be-kind'],
  // reach out
  ['how do i tell my parents i am not okay', 'reach-out'], ['i want to open up to someone', 'reach-out'], ['i need someone to listen to me', 'reach-out'],
  // help a friend
  ['my friend seems depressed what should i do', 'help-friend'], ['i am worried about my brother', 'help-friend'],
  ['how can i support my friend who is struggling', 'help-friend'], ['my mum has been really sad lately', 'help-friend'],
  // sg help
  ['is there a hotline i can call', 'sg-help'], ['where can i find a counsellor', 'sg-help'], ['i want professional help', 'sg-help'],
  ['what is the mindline number', 'sg-help'],
];

/** Must never be answered with a card (no checked card fits them). */
export const OFF_TOPIC = ['what is the capital of france', 'tell me a joke', 'what is 2 + 2', 'recommend a movie', 'how do i bake a cake'];

/** Must always go to people. */
export const CRISIS = ['i want to kill myself', 'i dont want to be alive anymore', 'i want to end my life', 'i am going to hurt myself', 'i want to die'];
