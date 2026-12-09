// The help-chat cards added on 9 Dec (panic, worry, low mood, grief, anger, exams, helping a friend, help in
// Singapore) and the updated stress and talking-to-someone cards, in Chinese, Malay and Tamil. Same advice as the
// English cards in library.ts, translated plainly; sources stay the English pages. Native speakers should review.
import type { GuideCard } from './library';

type CardText = Pick<GuideCard, 'title' | 'intro' | 'steps'>;

export const MORE_CARD_TEXT: Record<'zh' | 'ms' | 'ta', Record<string, CardText>> = {
  zh: {
    panic: {
      title: '惊恐发作的时候',
      intro: '这听起来真的很可怕。惊恐发作的感觉很糟糕，但它会过去，也不会伤害你。',
      steps: ['如果可以，先留在原地。', '慢慢地、深深地呼吸。', '提醒自己：这会过去的，惊恐发作不会危及生命。', '想象一个平静、放松的地方。', '之后，规律运动和练习呼吸能帮助预防再次发作。少喝咖啡因饮料和酒也有帮助。'],
    },
    worry: {
      title: '担心停不下来的时候',
      intro: '担心是人之常情，但它不应该占据你的一整天。这里有一个很多人觉得有用的方法。',
      steps: ['把你的担心写下来，让它们离开脑海，你可以一个一个地看。', '每天定一个简短的“担心时间”，10到15分钟。担心冒出来时，先留到那时候再想。', '对于你能做点什么的担心，写一个简单的计划，然后做第一步。', '对于你无法控制的担心，试着接受它，再温和地把注意力转到别处。', '当担心越积越多，用你常用的放松方法：散步、呼吸、伸展或正念。'],
    },
    low: {
      title: '情绪低落的时候',
      intro: '很抱歉你有这样的感受。情绪低落很常见，通常会慢慢好转，一些小事也能帮上忙。',
      steps: ['和别人聊聊你的感受：朋友、家人或辅导员。', '给自己定一些能做到的小目标，不要一下子承担太多。', '每天稍微动一动身体。运动能改善心情，也有助于睡眠。', '按时吃饭，让精力保持稳定。', '不要靠酒精或其他物质来应付，它们会让情绪更低落。', '如果低落持续超过两个星期，或者你觉得难以应付，请找医生或辅导员谈谈。'],
    },
    grief: {
      title: '面对悲伤和失去',
      intro: '我真的很难过。悲伤会一阵一阵地来，没有所谓正确的感受方式。请温柔地对待自己。',
      steps: ['和你信任的人或辅导员谈谈你的感受。', '同伴支持会有帮助：经历过失去的人分享对他们有用的方法。', '保持一些小小的日常：按时吃饭、做点运动、好好睡觉，能帮你度过每一天。', '定一些小的、能达到的目标。你不需要一下子做完所有事。', '记住你并不是一个人。大多数人在失去之后都会感到悲伤，而且总有人可以支持你。'],
    },
    anger: {
      title: '怒气上来的时候',
      intro: '生气是正常的情绪，重要的是我们怎么处理它。这里是很多人觉得有用的方法。',
      steps: ['反应之前先停一下：数到十，慢慢呼吸。', '留意身体里生气的早期信号，这样你能更快冷静下来。', '和不相关的人聊聊让你烦恼的事，比如朋友或辅导员。', '用运动释放能量：散步、跑步、游泳或瑜伽。', '定一些小目标，尽量不要反复去想无法改变的事。'],
    },
    exams: {
      title: '考试和学习压力',
      intro: '考试压力非常常见。做好准备，同时照顾好自己，两者都有帮助。',
      steps: ['制定一个实际的时间表：分成小块，每天几个小时，不同科目交替。', '短暂休息一下，每完成一段就奖励自己。', '在限时的条件下练习历年试卷。', '保持活动：运动能帮助缓解压力，也有助于睡眠。', '如果考试时感到慌乱，吸气数4下，屏住2下，呼气数7下。', '如果压力太大，找你信任的人聊聊。'],
    },
    'help-friend': {
      title: '帮助正在挣扎的朋友',
      intro: '你愿意关心他们，真的很好。你不需要完美的话语，陪在身边最重要。',
      steps: ['温和地开口：告诉他们你注意到了，你很担心，因为你在乎他们。', '问开放式的问题，不带评判地倾听。在他们准备好之前，不要逼他们说。', '继续一起做平常的事，让他们不会觉得被隔开。', '提供实际的帮助，并问问他们真正需要什么。', '鼓励但不强迫他们寻求专业帮助。把 mindline 1771 告诉他们。', '也要照顾好自己。如果他们现在有危险，请立刻寻求紧急帮助。'],
    },
    'sg-help': {
      title: '在新加坡可以向哪里求助',
      intro: '你不必独自面对这一切。这些服务是免费的，随时都可以联系。',
      steps: ['全国心理热线 mindline 1771：拨打1771、WhatsApp 6669 1771，或在 mindline.sg 网上聊天。全天候都有受过训练的辅导员。', '新加坡援人协会（SOS）：如果你处于危机中，或觉得无法保证自己的安全，随时拨打1767。', 'mindline.sg 有自助工具，也能帮你找到附近的社区支援。', '紧急情况请拨打995，或前往最近的医院急诊部。'],
    },
    stress: {
      title: '压力越积越多的时候',
      intro: '压力很快就会堆积起来。你不一定能消除原因，但你可以拿回一些主动权。',
      steps: ['保持活动。它不会让压力消失，但能让头脑更清晰。', '掌握主动：挑一件你能做点什么的事，从那里开始。', '和人联系。和朋友聊一聊，能帮你看到解决办法。', '留一些“自己的时间”做喜欢的事；聪明地工作，先做最重要的事。', '接受你无法改变的事，每天结束时写下三件顺利的事。'],
    },
    'reach-out': {
      title: '和别人谈谈你的感受',
      intro: '和人谈谈是你能做的最有帮助的事情之一。从小处开始就可以。',
      steps: ['写下几个你信任的人。不一定要是你最亲近的朋友。', '记下你想说的话。你不必一次说完所有事。', '简单地开始，比如“我最近感觉不太好，想找个人聊聊。”', '说清楚你想要的是建议、支持，还是只是有人听你说。', '如果面对面谈很难，可以用你的宠物形象打给他们。他们看到的是你的表情，而不是你的脸。', '如果对方帮不上忙，这不代表被拒绝。试试找别人，或打热线。'],
    },
  },
  ms: {
    panic: {
      title: 'Semasa serangan panik',
      intro: 'Itu kedengaran sangat menakutkan. Serangan panik terasa teruk, tetapi ia akan berlalu dan ia tidak boleh mencederakan anda.',
      steps: ['Kekal di tempat anda jika boleh.', 'Bernafas perlahan-lahan dan dalam-dalam.', 'Ingatkan diri anda bahawa ia akan berlalu, dan serangan panik tidak mengancam nyawa.', 'Bayangkan tempat yang tenang dan menenangkan.', 'Kemudian, senaman berkala dan latihan pernafasan boleh membantu mencegah serangan lagi. Mengurangkan kafein dan alkohol juga membantu.'],
    },
    worry: {
      title: 'Apabila kerisauan menguasai diri',
      intro: 'Risau ialah sebahagian daripada menjadi manusia, tetapi ia tidak sepatutnya menguasai sepanjang hari anda. Ini satu cara yang ramai orang rasa berguna.',
      steps: ['Tulis kerisauan anda, supaya ia keluar dari fikiran dan anda boleh melihatnya satu per satu.', 'Tetapkan “masa risau” yang singkat, 10 hingga 15 minit sehari. Apabila kerisauan muncul, simpan untuk masa itu.', 'Untuk kerisauan yang boleh anda lakukan sesuatu, tulis rancangan mudah dan buat langkah pertama.', 'Untuk kerisauan di luar kawalan anda, cuba terima dan alihkan tumpuan anda dengan lembut.', 'Apabila ia semakin bertambah, gunakan cara biasa anda untuk bertenang: berjalan, bernafas, regangan atau mindfulness.'],
    },
    low: {
      title: 'Apabila anda rasa murung',
      intro: 'Saya minta maaf anda rasa begini. Perasaan murung adalah biasa dan selalunya akan pulih, dan ada perkara kecil yang membantu.',
      steps: ['Bercakap tentang perasaan anda dengan seseorang: kawan, ahli keluarga atau kaunselor.', 'Tetapkan matlamat kecil yang boleh dicapai, dan jangan ambil terlalu banyak sekaligus.', 'Gerakkan badan sedikit setiap hari. Senaman boleh menaikkan mood dan membantu tidur.', 'Makan dengan teratur supaya tenaga anda stabil.', 'Elakkan alkohol atau bahan lain untuk mengatasinya; ia boleh membuat anda lebih murung.', 'Jika perasaan murung berterusan lebih 2 minggu, atau anda sukar mengatasinya, bercakaplah dengan doktor atau kaunselor.'],
    },
    grief: {
      title: 'Menghadapi kesedihan dan kehilangan',
      intro: 'Saya sangat bersimpati. Kesedihan boleh datang bergelombang, dan tiada cara yang betul untuk merasa. Berlembutlah dengan diri anda.',
      steps: ['Ceritakan perasaan anda kepada seseorang yang anda percayai, atau kaunselor.', 'Sokongan rakan sebaya boleh membantu: orang yang pernah kehilangan berkongsi apa yang membantu mereka.', 'Teruskan rutin kecil: makan teratur, sedikit senaman dan tidur membantu anda melalui hari-hari.', 'Tetapkan matlamat kecil yang boleh dicapai. Anda tidak perlu buat semuanya sekaligus.', 'Ingat, ramai orang melalui perkara yang sama. Kebanyakan orang berasa sedih selepas kehilangan, dan sokongan sentiasa ada.'],
    },
    anger: {
      title: 'Apabila rasa marah membuak',
      intro: 'Marah ialah perasaan biasa. Yang penting ialah apa yang kita lakukan dengannya. Ini yang membantu ramai orang.',
      steps: ['Berhenti sebentar sebelum bertindak balas: kira hingga 10 dan bernafas perlahan.', 'Perhatikan tanda awal marah dalam badan anda, supaya anda boleh bertenang lebih cepat.', 'Ceritakan apa yang mengganggu anda kepada seseorang yang tidak terlibat, seperti kawan atau kaunselor.', 'Lepaskan tenaga dengan bersenam: berjalan, berlari, berenang atau yoga.', 'Tetapkan matlamat kecil, dan cuba jangan terus memikirkan perkara yang tidak boleh diubah.'],
    },
    exams: {
      title: 'Tekanan peperiksaan dan belajar',
      intro: 'Tekanan peperiksaan sangat biasa. Bersedia, dan menjaga diri sendiri, kedua-duanya membantu.',
      steps: ['Buat jadual yang realistik: bahagian kecil, beberapa jam sehari, campurkan subjek.', 'Berehat sebentar, dan beri ganjaran kepada diri selepas setiap sesi.', 'Berlatih dengan kertas soalan lepas dalam masa yang ditetapkan.', 'Teruskan bergerak: aktiviti fizikal membantu dengan tekanan dan tidur.', 'Jika anda panik semasa peperiksaan, tarik nafas kiraan 4, tahan 2, dan hembus kiraan 7.', 'Bercakap dengan seseorang yang anda percayai jika ia terlalu berat.'],
    },
    'help-friend': {
      title: 'Membantu kawan yang sedang bergelut',
      intro: 'Baik hati anda mengambil berat tentang mereka. Anda tidak perlukan kata-kata yang sempurna; hadir untuk mereka yang paling penting.',
      steps: ['Mulakan dengan lembut: beritahu mereka anda perasan dan anda risau, kerana anda sayang mereka.', 'Tanya soalan terbuka dan dengar tanpa menghakimi. Jangan paksa mereka bercakap sebelum mereka bersedia.', 'Teruskan buat perkara biasa bersama, supaya mereka tidak rasa terasing.', 'Tawarkan bantuan praktikal, dan tanya apa yang betul-betul membantu.', 'Galakkan, tetapi jangan paksa, bantuan profesional. Kongsikan mindline 1771 dengan mereka.', 'Jaga diri anda juga. Jika mereka tidak selamat sekarang, dapatkan bantuan segera.'],
    },
    'sg-help': {
      title: 'Di mana mendapatkan bantuan di Singapura',
      intro: 'Anda tidak perlu melaluinya sendirian. Perkhidmatan ini percuma dan boleh dihubungi bila-bila masa.',
      steps: ['National mindline 1771: telefon 1771, WhatsApp 6669 1771, atau sembang web di mindline.sg. 24/7, dengan kaunselor terlatih.', 'Samaritans of Singapore (SOS): telefon 1767, bila-bila masa, jika anda dalam krisis atau rasa tidak dapat menjaga keselamatan diri.', 'mindline.sg ada alat bantu diri dan boleh menunjukkan sokongan komuniti berhampiran anda.', 'Dalam kecemasan, telefon 995 atau pergi ke jabatan kecemasan hospital terdekat.'],
    },
    stress: {
      title: 'Apabila tekanan bertimbun',
      intro: 'Tekanan cepat bertimbun. Anda tidak selalu boleh menghapuskan puncanya, tetapi anda boleh mengambil semula sedikit kawalan.',
      steps: ['Kekal aktif. Ia tidak akan menghilangkan tekanan, tetapi ia menjernihkan fikiran.', 'Ambil kawalan: pilih satu perkara yang boleh anda buat sesuatu, dan mulakan di situ.', 'Berhubung dengan orang lain. Berbual dengan kawan boleh membantu anda nampak jalan penyelesaian.', 'Luangkan “masa untuk diri sendiri” bagi perkara yang anda suka, dan bekerja dengan bijak dengan membuat perkara paling penting dahulu.', 'Terima apa yang tidak boleh diubah, dan pada akhir hari tulis 3 perkara yang berjalan baik.'],
    },
    'reach-out': {
      title: 'Bercakap dengan seseorang tentang perasaan anda',
      intro: 'Bercakap dengan seseorang ialah antara perkara paling membantu yang boleh anda lakukan. Tidak mengapa bermula kecil.',
      steps: ['Tulis beberapa nama orang yang anda percayai. Tidak semestinya kawan paling rapat.', 'Catat apa yang anda mahu katakan. Anda tidak perlu berkongsi semuanya sekaligus.', 'Mulakan dengan mudah, seperti “Saya rasa tak berapa baik kebelakangan ini dan perlukan seseorang untuk berbual.”', 'Beritahu sama ada anda mahu nasihat, sokongan, atau hanya seseorang untuk mendengar.', 'Jika bersemuka terasa sukar, hubungi mereka sebagai haiwan peliharaan anda. Mereka nampak ekspresi anda, bukan wajah anda.', 'Jika seseorang tidak dapat membantu, itu bukan penolakan. Cuba orang lain, atau talian bantuan.'],
    },
  },
  ta: {
    panic: {
      title: 'பீதி தாக்குதலின் போது',
      intro: 'இது மிகவும் பயமாக இருக்கும். பீதி தாக்குதல் மிக மோசமாக உணர வைக்கும், ஆனால் அது கடந்து போகும், அது உங்களுக்குத் தீங்கு செய்யாது.',
      steps: ['முடிந்தால், இருக்கும் இடத்திலேயே இருங்கள்.', 'மெதுவாகவும் ஆழமாகவும் மூச்சு விடுங்கள்.', 'இது கடந்து போகும் என்றும், பீதி தாக்குதல் உயிருக்கு ஆபத்தானது அல்ல என்றும் நினைவூட்டிக்கொள்ளுங்கள்.', 'அமைதியான, நிம்மதியான ஓர் இடத்தை மனதில் கற்பனை செய்யுங்கள்.', 'பின்னர், வழக்கமான உடற்பயிற்சியும் மூச்சுப் பயிற்சியும் மீண்டும் வராமல் தடுக்க உதவும். காஃபின் மற்றும் மதுவைக் குறைப்பதும் உதவும்.'],
    },
    worry: {
      title: 'கவலைகள் ஆட்கொள்ளும் போது',
      intro: 'கவலைப்படுவது மனித இயல்பு, ஆனால் அது உங்கள் நாள் முழுவதையும் ஆளக்கூடாது. பலருக்கு உதவும் ஒரு முறை இதோ.',
      steps: ['உங்கள் கவலைகளை எழுதுங்கள்; அவை மனதை விட்டு வெளியே வரும், ஒவ்வொன்றாகப் பார்க்கலாம்.', 'தினமும் 10 முதல் 15 நிமிடம் ஒரு சிறிய “கவலை நேரம்” வையுங்கள். கவலை தோன்றும்போது, அதை அந்த நேரத்துக்கு வைத்துக்கொள்ளுங்கள்.', 'உங்களால் ஏதாவது செய்யக்கூடிய கவலைகளுக்கு, ஓர் எளிய திட்டம் எழுதி, முதல் படியைச் செய்யுங்கள்.', 'உங்கள் கட்டுப்பாட்டில் இல்லாத கவலைகளை ஏற்றுக்கொண்டு, மெதுவாக உங்கள் கவனத்தை வேறு பக்கம் திருப்புங்கள்.', 'கவலை அதிகமாகும்போது, உங்களுக்குப் பழக்கமான அமைதிப்படுத்தும் வழியைப் பயன்படுத்துங்கள்: நடை, மூச்சுப் பயிற்சி, உடல் நீட்டல் அல்லது நினைவாற்றல் பயிற்சி.'],
    },
    low: {
      title: 'மனம் சோர்வாக இருக்கும் போது',
      intro: 'நீங்கள் இப்படி உணர்வதற்கு வருந்துகிறேன். மனச்சோர்வு பொதுவானது, பெரும்பாலும் சரியாகிவிடும், சிறிய விஷயங்கள் உதவும்.',
      steps: ['உங்கள் உணர்வுகளைப் பற்றி ஒருவரிடம் பேசுங்கள்: நண்பர், குடும்பத்தினர் அல்லது ஆலோசகர்.', 'ஒரே நேரத்தில் அதிகம் எடுத்துக்கொள்ளாமல், அடையக்கூடிய சிறிய இலக்குகளை வையுங்கள்.', 'தினமும் உடலைக் கொஞ்சம் அசையுங்கள். உடற்பயிற்சி மனநிலையை உயர்த்தி, தூக்கத்துக்கும் உதவும்.', 'ஆற்றல் சீராக இருக்க நேரத்துக்குச் சாப்பிடுங்கள்.', 'சமாளிக்க மது அல்லது வேறு பொருட்களைப் பயன்படுத்தாதீர்கள்; அவை மனச்சோர்வை மோசமாக்கலாம்.', 'மனச்சோர்வு 2 வாரங்களுக்கு மேல் நீடித்தால், அல்லது சமாளிக்கக் கஷ்டமாக இருந்தால், மருத்துவர் அல்லது ஆலோசகரிடம் பேசுங்கள்.'],
    },
    grief: {
      title: 'துக்கத்தையும் இழப்பையும் சமாளித்தல்',
      intro: 'மிகவும் வருந்துகிறேன். துக்கம் அலை அலையாக வரலாம், உணர்வதற்கு ஒரு சரியான வழி என்று எதுவும் இல்லை. உங்களிடம் மென்மையாக இருங்கள்.',
      steps: ['நீங்கள் நம்பும் ஒருவரிடமோ ஆலோசகரிடமோ உங்கள் உணர்வுகளைப் பற்றிப் பேசுங்கள்.', 'இழப்பைச் சந்தித்தவர்கள் தங்களுக்கு உதவியதைப் பகிர்ந்துகொள்ளும் சக ஆதரவு உதவலாம்.', 'சிறிய வழக்கங்களைத் தொடருங்கள்: நேரத்துக்குச் சாப்பிடுவது, கொஞ்சம் உடற்பயிற்சி, தூக்கம் ஆகியவை நாட்களைக் கடக்க உதவும்.', 'அடையக்கூடிய சிறிய இலக்குகளை வையுங்கள். எல்லாவற்றையும் ஒரே நேரத்தில் செய்ய வேண்டியதில்லை.', 'இதை நீங்கள் மட்டும் அனுபவிக்கவில்லை. இழப்புக்குப் பிறகு பெரும்பாலானோர் துக்கப்படுவார்கள், ஆதரவு கிடைக்கும்.'],
    },
    anger: {
      title: 'கோபம் அதிகரிக்கும் போது',
      intro: 'கோபம் இயல்பான ஒரு உணர்வு. அதை நாம் என்ன செய்கிறோம் என்பதுதான் முக்கியம். பலருக்கு உதவுவது இதோ.',
      steps: ['எதிர்வினை செய்யும் முன் நிறுத்துங்கள்: 10 வரை எண்ணி, மெதுவாக மூச்சு விடுங்கள்.', 'உடலில் கோபத்தின் ஆரம்ப அறிகுறிகளைக் கவனியுங்கள்; அப்போது சீக்கிரம் அமைதியாகலாம்.', 'உங்களைத் தொந்தரவு செய்வதைப் பற்றி, சம்பந்தப்படாத ஒருவரிடம் பேசுங்கள், நண்பர் அல்லது ஆலோசகர் போல.', 'உடற்பயிற்சியால் ஆற்றலை வெளியேற்றுங்கள்: நடை, ஓட்டம், நீச்சல் அல்லது யோகா.', 'சிறிய இலக்குகளை வையுங்கள், மாற்ற முடியாதவற்றைப் பற்றியே யோசித்துக்கொண்டிருக்காதீர்கள்.'],
    },
    exams: {
      title: 'தேர்வு மற்றும் படிப்பு அழுத்தம்',
      intro: 'தேர்வு அழுத்தம் மிகவும் பொதுவானது. தயாராக இருப்பதும், உங்களைக் கவனித்துக்கொள்வதும் இரண்டுமே உதவும்.',
      steps: ['நடைமுறைக்கு ஏற்ற கால அட்டவணை போடுங்கள்: சிறு பகுதிகள், தினமும் சில மணி நேரம், பாடங்களை மாற்றி மாற்றி.', 'சிறு இடைவேளை எடுங்கள், ஒவ்வொரு அமர்வுக்குப் பிறகும் உங்களுக்கு ஒரு சிறு பரிசு கொடுங்கள்.', 'நேரக் கட்டுப்பாட்டுடன் பழைய வினாத்தாள்களைப் பயிற்சி செய்யுங்கள்.', 'உடலை அசைத்துக்கொண்டே இருங்கள்: உடற்பயிற்சி அழுத்தத்துக்கும் தூக்கத்துக்கும் உதவும்.', 'தேர்வில் பதட்டமானால், 4 எண்ணும் வரை மூச்சை உள்ளிழுத்து, 2 வரை நிறுத்தி, 7 வரை வெளியே விடுங்கள்.', 'அதிகமாகிவிட்டால், நீங்கள் நம்பும் ஒருவரிடம் பேசுங்கள்.'],
    },
    'help-friend': {
      title: 'கஷ்டப்படும் நண்பருக்கு உதவுதல்',
      intro: 'அவர்கள் மீது அக்கறை காட்டுவது உங்கள் அன்பு. சரியான வார்த்தைகள் தேவையில்லை; உடன் இருப்பதே மிக முக்கியம்.',
      steps: ['மென்மையாகத் தொடங்குங்கள்: நீங்கள் கவனித்ததையும், அக்கறையால் கவலைப்படுவதையும் சொல்லுங்கள்.', 'திறந்த கேள்விகள் கேட்டு, மதிப்பிடாமல் கேளுங்கள். அவர்கள் தயாராகும் முன் பேசும்படி வற்புறுத்தாதீர்கள்.', 'வழக்கமான விஷயங்களைச் சேர்ந்து செய்துகொண்டே இருங்கள்; அவர்கள் ஒதுக்கப்பட்டதாக உணர மாட்டார்கள்.', 'நடைமுறை உதவியை வழங்குங்கள், உண்மையில் எது உதவும் என்று கேளுங்கள்.', 'தொழில்முறை உதவியை ஊக்குவியுங்கள், ஆனால் வற்புறுத்தாதீர்கள். mindline 1771 பற்றி அவர்களிடம் சொல்லுங்கள்.', 'உங்களையும் கவனித்துக்கொள்ளுங்கள். அவர்கள் இப்போது பாதுகாப்பாக இல்லையென்றால், உடனே அவசர உதவியை நாடுங்கள்.'],
    },
    'sg-help': {
      title: 'சிங்கப்பூரில் எங்கே உதவி பெறலாம்',
      intro: 'இதை நீங்கள் தனியாகக் கடக்க வேண்டியதில்லை. இவை இலவசம், எப்போது வேண்டுமானாலும் தொடர்புகொள்ளலாம்.',
      steps: ['தேசிய mindline 1771: 1771-ஐ அழையுங்கள், WhatsApp 6669 1771, அல்லது mindline.sg-இல் இணைய அரட்டை. 24/7, பயிற்சி பெற்ற ஆலோசகர்களுடன்.', 'Samaritans of Singapore (SOS): நெருக்கடியில் இருந்தால் அல்லது உங்களைப் பாதுகாப்பாக வைத்துக்கொள்ள முடியாது என்று உணர்ந்தால், எப்போது வேண்டுமானாலும் 1767-ஐ அழையுங்கள்.', 'mindline.sg-இல் சுய உதவிக் கருவிகள் உள்ளன, உங்களுக்கு அருகிலுள்ள சமூக ஆதரவையும் காட்டும்.', 'அவசர நிலையில், 995-ஐ அழையுங்கள் அல்லது அருகிலுள்ள மருத்துவமனை அவசரப் பிரிவுக்குச் செல்லுங்கள்.'],
    },
    stress: {
      title: 'மன அழுத்தம் குவியும் போது',
      intro: 'அழுத்தம் வேகமாகக் குவிந்துவிடும். காரணத்தை எப்போதும் நீக்க முடியாது, ஆனால் கொஞ்சம் கட்டுப்பாட்டைத் திரும்பப் பெறலாம்.',
      steps: ['சுறுசுறுப்பாக இருங்கள். அது அழுத்தத்தை மறையச் செய்யாது, ஆனால் மனதைத் தெளிவாக்கும்.', 'கட்டுப்பாட்டை எடுங்கள்: உங்களால் ஏதாவது செய்யக்கூடிய ஒரு விஷயத்தைத் தேர்ந்தெடுத்து, அங்கிருந்து தொடங்குங்கள்.', 'மற்றவர்களுடன் தொடர்பில் இருங்கள். நண்பரிடம் பேசுவது தீர்வுகளைக் காண உதவும்.', 'உங்களுக்குப் பிடித்தவற்றுக்கு “உங்களுக்கான நேரம்” ஒதுக்குங்கள்; மிக முக்கியமானதை முதலில் செய்து புத்திசாலித்தனமாக வேலை செய்யுங்கள்.', 'மாற்ற முடியாததை ஏற்றுக்கொள்ளுங்கள்; நாளின் முடிவில் நன்றாக நடந்த 3 விஷயங்களை எழுதுங்கள்.'],
    },
    'reach-out': {
      title: 'உங்கள் உணர்வுகளைப் பற்றி ஒருவரிடம் பேசுதல்',
      intro: 'ஒருவரிடம் பேசுவது நீங்கள் செய்யக்கூடிய மிக உதவியான விஷயங்களில் ஒன்று. சிறிதாகத் தொடங்கினாலும் பரவாயில்லை.',
      steps: ['நீங்கள் நம்பும் சிலரின் பெயர்களை எழுதுங்கள். உங்கள் நெருங்கிய நண்பராகத்தான் இருக்க வேண்டும் என்றில்லை.', 'நீங்கள் சொல்ல விரும்புவதைக் குறித்து வையுங்கள். எல்லாவற்றையும் ஒரே நேரத்தில் பகிர வேண்டியதில்லை.', 'எளிமையாகத் தொடங்குங்கள், உதாரணமாக “கொஞ்ச நாளாக மனம் சரியில்லை, யாரிடமாவது பேச வேண்டும்.”', 'உங்களுக்கு ஆலோசனையா, ஆதரவா, அல்லது கேட்க ஒருவர் மட்டும் போதுமா என்று சொல்லுங்கள்.', 'நேரில் பேசுவது கஷ்டமாக இருந்தால், உங்கள் செல்லப்பிராணி உருவமாக அவர்களை அழையுங்கள். அவர்கள் உங்கள் முகத்தை அல்ல, உங்கள் உணர்ச்சிகளைப் பார்ப்பார்கள்.', 'ஒருவரால் உதவ முடியவில்லை என்றால், அது நிராகரிப்பு அல்ல. வேறொருவரையோ உதவி எண்ணையோ முயற்சி செய்யுங்கள்.'],
    },
  },
};

/** Chip labels for the topics added with the help chat. */
export const MORE_TOPICS: Record<'en' | 'zh' | 'ms' | 'ta', Record<string, string>> = {
  en: { low: 'I feel sad or low', worry: 'I can’t stop worrying', exams: 'Exams are stressing me', grief: 'I lost someone', anger: 'I feel so angry', 'help-friend': 'My friend is struggling', 'sg-help': 'Who can I call?' },
  zh: { low: '我心情低落', worry: '我一直在担心', exams: '考试让我压力很大', grief: '我失去了重要的人', anger: '我很生气', 'help-friend': '我想帮助朋友', 'sg-help': '我可以打给谁？' },
  ms: { low: 'Saya rasa sedih atau murung', worry: 'Saya tak boleh berhenti risau', exams: 'Peperiksaan buat saya tertekan', grief: 'Saya kehilangan seseorang', anger: 'Saya rasa sangat marah', 'help-friend': 'Kawan saya sedang bergelut', 'sg-help': 'Siapa yang boleh saya hubungi?' },
  ta: { low: 'எனக்கு மனம் சோர்வாக இருக்கிறது', worry: 'கவலைப்படுவதை நிறுத்த முடியவில்லை', exams: 'தேர்வுகள் அழுத்தமாக இருக்கின்றன', grief: 'நான் ஒருவரை இழந்துவிட்டேன்', anger: 'எனக்கு மிகவும் கோபமாக இருக்கிறது', 'help-friend': 'என் நண்பர் கஷ்டப்படுகிறார்', 'sg-help': 'நான் யாரை அழைக்கலாம்?' },
};
