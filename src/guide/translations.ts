// P5 add-on: the guide in Chinese, Malay and Tamil. Same advice as the English cards, translated plainly;
// the sources stay the English NHS / WHO pages. Have native speakers review before a real pilot (docs/SAFETY.md).
import type { GuideCard } from './library';
import type { Lang } from './languages';

interface UiText {
  welcome: (pet: string) => string;
  hello: string;
  unsure: string;
  bannerStrong: string;
  banner: string;
  source: string;
  concern: string;
  talk: string;
  handoffTitle: string;
  handoffBody: string;
  handoffButton: string;
  placeholder: string;
  ask: string;
  privacy: string;
  language: string;
  topics: Record<string, string>; // chip labels, by card id
}

export const UI: Record<Lang, UiText> = {
  en: {
    welcome: pet => `Hi, I’m ${pet}. Tell me how you’re feeling, or pick one below. I only share tips from trusted health sources, and I’ll always show you where they’re from.`,
    hello: 'Hello! How are you feeling today?',
    unsure: 'I’m not sure I have a good tip for that, and I’d rather not guess. You could pick a topic below, or talk it through with a person you trust.',
    bannerStrong: 'Not a counsellor.',
    banner: 'Tips come only from the NHS and WHO, with the source shown. In an emergency, call 995.',
    source: 'Source:',
    concern: 'It sounds like a lot right now. Talking to a person can really help.',
    talk: 'Talk to someone',
    handoffTitle: 'Let’s get you to a person',
    handoffBody: 'What you said matters, and it’s more than I should help with. People are ready to talk right now.',
    handoffButton: 'See who to call',
    placeholder: 'How are you feeling?',
    ask: 'Ask',
    privacy: 'Your words stay on this device. Nothing you type here is sent anywhere.',
    language: 'Language',
    topics: { breathing: 'I feel anxious', lonely: 'I feel lonely', sleep: 'I can’t sleep', stress: 'Too much to do', 'reach-out': 'I want to talk to someone', 'be-kind': 'I’m being hard on myself' },
  },
  zh: {
    welcome: pet => `你好，我是${pet}。告诉我你现在的感受，或者从下面选一个。我只分享来自可靠健康来源的建议，并且一定会注明出处。`,
    hello: '你好！今天感觉怎么样？',
    unsure: '这个我可能没有合适的建议，我也不想乱猜。你可以从下面选一个话题，或者和你信任的人聊一聊。',
    bannerStrong: '我不是辅导员。',
    banner: '建议只来自英国国家医疗服务体系（NHS）和世界卫生组织（WHO），并附上英文出处。紧急情况请拨打995。',
    source: '出处：',
    concern: '听起来你现在承受了很多。和人聊聊真的会有帮助。',
    talk: '找人聊聊',
    handoffTitle: '我们帮你找个人聊聊',
    handoffBody: '你说的话很重要，这已经超出了我能帮忙的范围。现在就有人愿意和你聊。',
    handoffButton: '看看可以打给谁',
    placeholder: '你现在感觉怎么样？',
    ask: '发送',
    privacy: '你说的话只留在这台设备上，在这里输入的内容不会被发送到任何地方。',
    language: '语言',
    topics: { breathing: '我很焦虑', lonely: '我感到孤单', sleep: '我睡不着', stress: '事情太多了', 'reach-out': '我想找人聊聊', 'be-kind': '我对自己太苛刻了' },
  },
  ms: {
    welcome: pet => `Hai, saya ${pet}. Beritahu saya apa yang anda rasa, atau pilih satu di bawah. Saya hanya berkongsi tip daripada sumber kesihatan yang dipercayai, dan sentiasa tunjukkan sumbernya.`,
    hello: 'Hai! Apa khabar? Bagaimana perasaan anda hari ini?',
    unsure: 'Saya mungkin tiada tip yang sesuai untuk itu, dan saya tidak mahu meneka. Anda boleh pilih topik di bawah, atau berbual dengan orang yang anda percayai.',
    bannerStrong: 'Bukan kaunselor.',
    banner: 'Tip hanya daripada NHS dan WHO, dengan sumber dalam Bahasa Inggeris. Dalam kecemasan, hubungi 995.',
    source: 'Sumber:',
    concern: 'Nampaknya banyak yang anda hadapi sekarang. Bercakap dengan seseorang boleh sangat membantu.',
    talk: 'Bercakap dengan seseorang',
    handoffTitle: 'Mari hubungkan anda dengan seseorang',
    handoffBody: 'Apa yang anda katakan itu penting, dan ia lebih daripada apa yang patut saya bantu. Ada orang yang sedia bercakap dengan anda sekarang.',
    handoffButton: 'Lihat siapa yang boleh dihubungi',
    placeholder: 'Apa yang anda rasa?',
    ask: 'Tanya',
    privacy: 'Kata-kata anda kekal dalam peranti ini. Apa yang anda taip di sini tidak dihantar ke mana-mana.',
    language: 'Bahasa',
    topics: { breathing: 'Saya rasa cemas', lonely: 'Saya rasa sunyi', sleep: 'Saya tak boleh tidur', stress: 'Terlalu banyak kerja', 'reach-out': 'Saya nak bercakap dengan seseorang', 'be-kind': 'Saya terlalu keras dengan diri sendiri' },
  },
  ta: {
    welcome: pet => `வணக்கம், நான் ${pet}. நீங்கள் எப்படி உணர்கிறீர்கள் என்று சொல்லுங்கள், அல்லது கீழே ஒன்றைத் தேர்ந்தெடுங்கள். நம்பகமான சுகாதார மூலங்களிலிருந்து மட்டுமே குறிப்புகளைப் பகிர்வேன், அவை எங்கிருந்து வந்தவை என்றும் காட்டுவேன்.`,
    hello: 'வணக்கம்! இன்று எப்படி உணர்கிறீர்கள்?',
    unsure: 'இதற்கு என்னிடம் நல்ல குறிப்பு இல்லாமல் இருக்கலாம், ஊகிக்க நான் விரும்பவில்லை. கீழே ஒரு தலைப்பைத் தேர்ந்தெடுக்கலாம், அல்லது நம்பிக்கையான ஒருவரிடம் பேசலாம்.',
    bannerStrong: 'நான் ஆலோசகர் அல்ல.',
    banner: 'குறிப்புகள் NHS மற்றும் WHO-விடமிருந்து மட்டுமே, ஆங்கில மூலத்துடன். அவசரநிலையில் 995-ஐ அழைக்கவும்.',
    source: 'மூலம்:',
    concern: 'இப்போது நிறைய சுமை இருப்பது போலத் தெரிகிறது. ஒருவரிடம் பேசுவது உண்மையிலேயே உதவும்.',
    talk: 'ஒருவரிடம் பேசுங்கள்',
    handoffTitle: 'உங்களை ஒருவரிடம் இணைப்போம்',
    handoffBody: 'நீங்கள் சொன்னது முக்கியமானது, அது நான் உதவக்கூடியதை விட அதிகம். இப்போதே உங்களுடன் பேச மனிதர்கள் தயாராக இருக்கிறார்கள்.',
    handoffButton: 'யாரை அழைக்கலாம் என்று பாருங்கள்',
    placeholder: 'நீங்கள் எப்படி உணர்கிறீர்கள்?',
    ask: 'கேள்',
    privacy: 'உங்கள் வார்த்தைகள் இந்தச் சாதனத்திலேயே இருக்கும். இங்கே தட்டச்சு செய்வது எங்கும் அனுப்பப்படாது.',
    language: 'மொழி',
    topics: { breathing: 'எனக்குப் பதட்டமாக இருக்கிறது', lonely: 'நான் தனிமையாக உணர்கிறேன்', sleep: 'எனக்குத் தூக்கம் வரவில்லை', stress: 'செய்ய வேண்டியது அதிகம்', 'reach-out': 'நான் ஒருவரிடம் பேச விரும்புகிறேன்', 'be-kind': 'நான் என்னிடமே கடுமையாக இருக்கிறேன்' },
  },
};

type CardText = Pick<GuideCard, 'title' | 'intro' | 'steps'>;

/** Card text by language and card id. English lives in library.ts. */
export const CARD_TEXT: Record<Exclude<Lang, 'en'>, Record<string, CardText>> = {
  zh: {
    breathing: {
      title: '让人平静的呼吸练习',
      intro: '我们一起慢下来。只需要几分钟，在哪里都可以做。',
      steps: ['找个舒服的姿势，坐着、站着或躺着都行。松开身上紧绷的衣物。', '用鼻子轻轻吸气。有些人会从1数到5。', '不要憋气，用嘴巴慢慢把气呼出来，同样从1数到5。', '持续3到5分钟。每天练习，效果最好。'],
    },
    grounding: {
      title: '情绪像暴风雨时，让自己稳下来',
      intro: '当情绪变得很强烈时，这个练习能帮你稳住自己，就像暴风雨中的船锚。',
      steps: ['慢慢把双脚踩向地面，感受它们在那里。', '稍微坐直一点，轻轻地把双手合在一起按压。', '看看四周：留意五样你看得到的东西，和几种你听得到的声音。', '承认这些情绪的存在，然后把注意力带回你此刻正在做的事。'],
    },
    lonely: {
      title: '感到孤单的时候',
      intro: '感到孤单是很常见的，这不是你的错，而且会过去。以下是一些帮助过很多人的小方法。',
      steps: ['把你的感受告诉一个人：朋友、家人或辅导员。', '参加和你兴趣有关的小组或课程，认识志同道合的人。', '花一点时间到户外走走，或者去当义工：帮助别人能让你感觉和人有联系。', '少在社交媒体上和别人比较。大家多半只分享自己最好的时刻。'],
    },
    sleep: {
      title: '睡得更好',
      intro: '生活作息上的小改变，对睡眠会有很大帮助。试试其中一两个。',
      steps: ['每天在差不多的时间上床、起床。', '睡前大约一小时，把手机和屏幕放下。', '做些让自己放松的事：看看书，或做个呼吸练习。', '如果烦恼让你睡不着，把它们写下来，或者和信任的人聊一聊。', '如果睡不着，不要勉强自己。舒服地躺着休息，让睡意自然到来。'],
    },
    'reach-out': {
      title: '向别人倾诉',
      intro: '和别人聊聊，是你能为自己做的最有帮助的事情之一。从小处开始也没关系。',
      steps: ['选一个让你感到安心的人：朋友、家人、老师或辅导员。', '可以从简单的话开始，比如：“可以聊聊吗？我最近感觉不太好。”', '如果当面说很难，可以在 Mirrorpet 里用你的虚拟形象打给他们。他们会看到你的表情，而不是你的脸。', '你也可以随时打热线，和受过训练的人聊聊（见 Reach out）。'],
    },
    'be-kind': {
      title: '善待自己',
      intro: '日子难过的时候，脑海里的声音可能会变得很苛刻。我们试着对自己温柔一点。',
      steps: ['留意那个不友善的想法，并把它说出来：“我正在产生‘我不够好’的想法。”', '轻轻把手放在胸口或手臂上，就像在安慰一个朋友。', '问问自己：如果朋友有这样的感受，我会对他说什么？把这些话对自己说。', '然后选一件小小的、善待自己的事，今天就去做。'],
    },
    stress: {
      title: '事情太多的时候',
      intro: '压力很快就会堆积起来。把事情拆小，同时照顾好自己，会有很大帮助。',
      steps: ['把脑海里所有的事情写下来，然后只挑一个小小的下一步。', '休息一下，稍微活动身体，哪怕只是散散步。', '照顾好基本需要：喝水、吃饭和睡觉，会让压力更容易应付。', '告诉别人你的近况。你不必一个人扛。'],
    },
  },
  ms: {
    breathing: {
      title: 'Latihan pernafasan untuk bertenang',
      intro: 'Mari kita perlahankan sedikit bersama-sama. Ia hanya mengambil beberapa minit dan boleh dibuat di mana-mana.',
      steps: ['Duduk, berdiri atau baring dengan selesa. Longgarkan apa-apa yang ketat.', 'Tarik nafas perlahan-lahan melalui hidung. Ada orang yang mengira dari 1 hingga 5.', 'Tanpa menahan nafas, hembus perlahan-lahan melalui mulut sambil mengira 1 hingga 5 sekali lagi.', 'Teruskan selama 3 hingga 5 minit. Ia paling berkesan jika diamalkan setiap hari.'],
    },
    grounding: {
      title: 'Menenangkan diri apabila emosi rasa seperti ribut',
      intro: 'Apabila perasaan menjadi sangat kuat, latihan ini membantu anda menstabilkan diri, seperti sauh ketika ribut.',
      steps: ['Tekan kaki anda perlahan-lahan ke lantai dan rasai ia di situ.', 'Duduk tegak sedikit, dan tekan kedua-dua tangan anda bersama dengan lembut.', 'Lihat sekeliling: perhatikan lima benda yang anda nampak, dan beberapa bunyi yang anda dengar.', 'Sedari bahawa perasaan itu ada, kemudian bawa perhatian anda kembali kepada apa yang anda sedang buat sekarang.'],
    },
    lonely: {
      title: 'Apabila anda rasa sunyi',
      intro: 'Rasa sunyi adalah perkara biasa, dan ia bukan salah anda. Ia boleh berlalu. Ini beberapa perkara kecil yang membantu ramai orang.',
      steps: ['Beritahu seseorang apa yang anda rasa: kawan, ahli keluarga atau kaunselor.', 'Cuba sertai kumpulan atau kelas tentang sesuatu yang anda minati, supaya anda bertemu orang yang sama minat.', 'Luangkan sedikit masa di luar, atau jadi sukarelawan: membantu orang lain boleh membuat anda rasa lebih dekat dengan orang.', 'Kurangkan membandingkan diri di media sosial. Kebanyakan orang hanya berkongsi saat terbaik mereka.'],
    },
    sleep: {
      title: 'Tidur dengan lebih lena',
      intro: 'Perubahan kecil pada rutin anda boleh memberi perbezaan besar kepada tidur. Cuba satu atau dua daripada ini.',
      steps: ['Tidur dan bangun pada waktu yang lebih kurang sama setiap hari.', 'Jauhkan telefon dan skrin kira-kira sejam sebelum tidur.', 'Tenangkan diri dengan sesuatu yang santai: membaca, atau latihan pernafasan.', 'Jika kerisauan membuat anda berjaga, tuliskannya atau bincangkannya dengan orang yang anda percayai.', 'Jika anda tidak dapat tidur, jangan paksa diri. Berehat dengan selesa dan biarkan tidur datang sendiri.'],
    },
    'reach-out': {
      title: 'Menghubungi seseorang',
      intro: 'Bercakap dengan seseorang ialah antara perkara paling membantu yang boleh anda lakukan. Tidak mengapa untuk bermula sedikit demi sedikit.',
      steps: ['Pilih seorang yang membuat anda rasa selamat: kawan, ahli keluarga, guru atau kaunselor.', 'Anda boleh mulakan dengan sesuatu yang mudah, seperti "Boleh kita berbual? Saya rasa tak berapa baik kebelakangan ini."', 'Jika sukar bercakap secara bersemuka, hubungi mereka melalui Mirrorpet sebagai avatar anda. Mereka akan nampak ekspresi anda, bukan wajah anda.', 'Anda juga boleh bercakap dengan orang terlatih pada bila-bila masa melalui talian bantuan (lihat Reach out).'],
    },
    'be-kind': {
      title: 'Berbaik dengan diri sendiri',
      intro: 'Apabila keadaan sukar, suara dalam kepala kita boleh menjadi sangat keras. Mari kita cuba berlembut sedikit dengan diri anda.',
      steps: ['Sedari fikiran yang tidak baik itu, dan namakannya: "Saya sedang ada fikiran bahawa saya tidak cukup baik."', 'Letakkan tangan di dada atau lengan anda dengan lembut, seperti sedang memujuk seorang kawan.', 'Tanya: apa yang akan saya katakan kepada kawan yang rasa begini? Katakan itu kepada diri sendiri.', 'Kemudian pilih satu perkara kecil yang baik untuk diri anda hari ini.'],
    },
    stress: {
      title: 'Apabila terlalu banyak perkara perlu dibuat',
      intro: 'Tekanan cepat bertimbun. Memecahkannya kepada bahagian kecil dan menjaga diri boleh sangat membantu.',
      steps: ['Tulis semua yang ada dalam fikiran, kemudian pilih satu langkah kecil yang seterusnya sahaja.', 'Ambil rehat sekejap dan gerakkan badan sedikit, walaupun hanya berjalan sebentar.', 'Jaga perkara asas: air, makanan dan tidur membuatkan tekanan lebih mudah dikawal.', 'Beritahu seseorang keadaan anda. Anda tidak perlu menanggungnya seorang diri.'],
    },
  },
  ta: {
    breathing: {
      title: 'அமைதி தரும் மூச்சுப் பயிற்சி',
      intro: 'நாம் சேர்ந்து கொஞ்சம் மெதுவாகலாம். இதற்குச் சில நிமிடங்களே ஆகும், எங்கு வேண்டுமானாலும் செய்யலாம்.',
      steps: ['உட்கார்ந்தோ, நின்றோ, படுத்தோ வசதியாக இருங்கள். இறுக்கமாக இருப்பதைத் தளர்த்துங்கள்.', 'மூக்கின் வழியாக மெதுவாக மூச்சை உள்ளிழுங்கள். சிலர் 1 முதல் 5 வரை எண்ணுவார்கள்.', 'மூச்சைப் பிடித்து வைக்காமல், வாய் வழியாக மெதுவாக வெளியே விடுங்கள்; மீண்டும் 1 முதல் 5 வரை எண்ணுங்கள்.', '3 முதல் 5 நிமிடங்கள் தொடருங்கள். தினமும் பயிற்சி செய்தால் அதிகம் உதவும்.'],
    },
    grounding: {
      title: 'உணர்ச்சிகள் புயல் போல இருக்கும்போது நிலைப்படுத்திக்கொள்ள',
      intro: 'உணர்வுகள் மிகவும் வலுவாகும்போது, புயலில் நங்கூரம் போல உங்களை நிலைப்படுத்திக்கொள்ள இது உதவும்.',
      steps: ['உங்கள் பாதங்களை மெதுவாகத் தரையில் அழுத்தி, அவை அங்கே இருப்பதை உணருங்கள்.', 'கொஞ்சம் நிமிர்ந்து உட்கார்ந்து, இரு கைகளையும் மெதுவாக ஒன்றோடொன்று அழுத்துங்கள்.', 'சுற்றிப் பாருங்கள்: நீங்கள் பார்க்கும் ஐந்து பொருட்களையும், கேட்கும் சில ஒலிகளையும் கவனியுங்கள்.', 'உங்கள் உணர்வுகள் இருப்பதை ஏற்றுக்கொண்டு, இப்போது செய்துகொண்டிருப்பதின் மீது கவனத்தைத் திருப்புங்கள்.'],
    },
    lonely: {
      title: 'தனிமையாக உணரும்போது',
      intro: 'தனிமையாக உணர்வது மிகவும் சகஜம், அது உங்கள் தவறு அல்ல. அது கடந்து போகும். பலருக்கு உதவிய சில சிறிய விஷயங்கள் இதோ.',
      steps: ['உங்கள் உணர்வுகளை ஒருவரிடம் சொல்லுங்கள்: நண்பர், குடும்பத்தினர் அல்லது ஆலோசகர்.', 'உங்களுக்குப் பிடித்த ஒன்றைச் சுற்றியுள்ள குழு அல்லது வகுப்பில் சேருங்கள்; அதே ஆர்வமுள்ளவர்களைச் சந்திப்பீர்கள்.', 'கொஞ்ச நேரம் வெளியே செலவிடுங்கள், அல்லது தன்னார்வத் தொண்டு செய்யுங்கள்: பிறருக்கு உதவுவது மற்றவர்களுடன் இணைந்திருப்பதாக உணர வைக்கும்.', 'சமூக ஊடகங்களில் உங்களை மற்றவர்களுடன் ஒப்பிடுவதைக் குறையுங்கள். பெரும்பாலானோர் தங்கள் சிறந்த தருணங்களையே பகிர்கிறார்கள்.'],
    },
    sleep: {
      title: 'நன்றாகத் தூங்க',
      intro: 'உங்கள் அன்றாட வழக்கத்தில் சிறிய மாற்றங்கள் தூக்கத்தில் பெரிய வித்தியாசத்தை ஏற்படுத்தும். இவற்றில் ஒன்றிரண்டை முயற்சி செய்யுங்கள்.',
      steps: ['தினமும் ஏறக்குறைய ஒரே நேரத்தில் படுக்கைக்குச் சென்று, ஒரே நேரத்தில் எழுந்திருங்கள்.', 'தூங்குவதற்கு ஒரு மணி நேரம் முன்பு கைபேசி மற்றும் திரைகளை ஒதுக்கி வையுங்கள்.', 'அமைதியான ஏதாவது செய்து ஓய்வெடுங்கள்: வாசிப்பு, அல்லது மூச்சுப் பயிற்சி.', 'கவலைகள் உங்களைத் தூங்கவிடாமல் செய்தால், அவற்றை எழுதுங்கள் அல்லது நம்பிக்கையான ஒருவரிடம் பேசுங்கள்.', 'தூக்கம் வரவில்லை என்றால், வற்புறுத்த வேண்டாம். வசதியாக ஓய்வெடுங்கள், தூக்கம் தானாக வரட்டும்.'],
    },
    'reach-out': {
      title: 'ஒருவரிடம் மனம் திறந்து பேசுவது',
      intro: 'ஒருவரிடம் பேசுவது நீங்கள் செய்யக்கூடிய மிகவும் உதவியான விஷயங்களில் ஒன்று. சிறிதாகத் தொடங்கினாலும் பரவாயில்லை.',
      steps: ['பாதுகாப்பாக உணர வைக்கும் ஒருவரைத் தேர்ந்தெடுங்கள்: நண்பர், குடும்பத்தினர், ஆசிரியர் அல்லது ஆலோசகர்.', 'எளிமையாகத் தொடங்கலாம், உதாரணமாக: "நாம் பேசலாமா? கொஞ்ச நாளாக நான் நன்றாக இல்லை."', 'நேருக்கு நேர் பேசுவது கடினமாக இருந்தால், Mirrorpet-இல் உங்கள் அவதாரமாக அவர்களை அழையுங்கள். அவர்கள் உங்கள் முகத்தைப் பார்க்க மாட்டார்கள், உங்கள் முகபாவனைகளை மட்டுமே பார்ப்பார்கள்.', 'உதவி எண்ணில் பயிற்சி பெற்றவர்களிடமும் எப்போது வேண்டுமானாலும் பேசலாம் (Reach out பார்க்கவும்).'],
    },
    'be-kind': {
      title: 'உங்களிடம் நீங்களே அன்பாக இருப்பது',
      intro: 'கஷ்டமான நேரங்களில், நம் மனதில் ஒலிக்கும் குரல் மிகவும் கடுமையாகலாம். உங்களிடம் கொஞ்சம் அன்பாக இருக்க முயற்சிப்போம்.',
      steps: ['அந்தக் கடுமையான எண்ணத்தைக் கவனித்து, அதற்குப் பெயரிடுங்கள்: "நான் போதுமானவர் இல்லை என்ற எண்ணம் எனக்கு வருகிறது."', 'ஒரு நண்பரைத் தேற்றுவது போல, உங்கள் மார்பின் மீதோ கையின் மீதோ மெதுவாகக் கை வையுங்கள்.', 'கேளுங்கள்: இப்படி உணரும் ஒரு நண்பரிடம் நான் என்ன சொல்வேன்? அதையே உங்களுக்கும் சொல்லுங்கள்.', 'பிறகு, இன்று உங்களுக்காகச் செய்யக்கூடிய ஒரு சிறிய, அன்பான விஷயத்தைத் தேர்ந்தெடுங்கள்.'],
    },
    stress: {
      title: 'செய்ய வேண்டியது அதிகமாக இருக்கும்போது',
      intro: 'அழுத்தம் வேகமாகக் குவிந்துவிடும். வேலையைச் சிறிய பகுதிகளாகப் பிரித்து, உங்களைக் கவனித்துக்கொள்வது மிகவும் உதவும்.',
      steps: ['மனதில் உள்ள அனைத்தையும் எழுதுங்கள், பிறகு அடுத்து செய்ய ஒரு சிறிய படியை மட்டும் தேர்ந்தெடுங்கள்.', 'சிறிய இடைவேளைகள் எடுத்து, உடலைக் கொஞ்சம் அசையுங்கள், ஒரு சிறு நடையாக இருந்தாலும் சரி.', 'அடிப்படைகளைக் கவனியுங்கள்: தண்ணீர், உணவு, தூக்கம் ஆகியவை மன அழுத்தத்தைச் சமாளிக்க உதவும்.', 'நீங்கள் எப்படி இருக்கிறீர்கள் என்று ஒருவரிடம் சொல்லுங்கள். இதை நீங்கள் தனியாகச் சுமக்க வேண்டியதில்லை.'],
    },
  },
};

/** The card in the given language (falls back to English for anything missing). */
export function localizeCard(card: GuideCard, lang: Lang): GuideCard {
  return lang === 'en' ? card : { ...card, ...CARD_TEXT[lang][card.id] };
}
