// P5 add-on: extra words the guide recognises, by card id, beside the English ones in library.ts.
// Chinese (simplified + traditional), Malay, Tamil, plus Singlish and dialect people really type:
// Hokkien (romanised) and Cantonese (written). Matching rules are in retrieve.ts.
// Tamil words take endings (பதட்டம் -> பதட்டமாக), so Tamil keywords are stems that match every form.
export const MORE_KEYWORDS: Record<string, string[]> = {
  breathing: [
    '焦虑', '焦慮', '紧张', '緊張', '恐慌', '心慌', '害怕', '担心', '擔心', '不安', '心跳很快', '喘不过气', '好惊', '好驚',
    'cemas', 'risau', 'bimbang', 'takut', 'gelisah', 'panik', 'gementar', 'berdebar',
    'பதட்ட', 'பயம்', 'பயமா', 'கவலை', 'படபட',
    'kan cheong', 'kancheong', 'gan cheong', 'ganchiong',
  ],
  grounding: [
    '想太多', '胡思乱想', '胡思亂想', '情绪', '情緒', '生气', '生氣', '愤怒', '憤怒', '烦躁', '煩躁', '崩溃', '崩潰', '谂太多', '諗太多', '好嬲',
    'marah', 'emosi', 'serabut', 'kusut', 'fikir banyak', 'terlalu fikir',
    'கோப', 'எரிச்ச', 'அதிகமாக யோசி',
    'emo', 'buay song', 'kek sim',
  ],
  lonely: [
    '孤单', '孤單', '孤独', '孤獨', '寂寞', '一个人', '一個人', '没有朋友', '沒有朋友', '没人陪', '沒人陪', '没人理我', '沒人理我', '冇人陪', '冇朋友', '冇人理',
    'sunyi', 'kesunyian', 'keseorangan', 'seorang diri', 'sorang sorang', 'tiada kawan', 'takde kawan', 'tak ada kawan', 'rindu',
    'தனிமை', 'தனியா', 'நண்பர்கள் இல்லை', 'யாரும் இல்லை',
    'bo lang', 'bo kawan',
  ],
  sleep: [
    '睡不着', '睡不著', '失眠', '睡不好', '很累', '好累', '疲倦', '瞓唔着', '瞓唔著', '好攰',
    'tidur', 'susah tidur', 'penat', 'letih', 'mengantuk',
    'தூக்க', 'தூங்க முடியவில்லை', 'சோர்வ', 'களைப்ப',
    'shag', 'cannot sleep',
  ],
  'reach-out': [
    '找人聊', '想倾诉', '想傾訴', '倾诉', '傾訴', '辅导员', '輔導員', '帮忙', '幫忙', '搵人倾', '搵人傾',
    'bercakap', 'berbual', 'luah perasaan', 'luahkan', 'kaunselor', 'tolong', 'bantuan',
    'பேச வேண்டும்', 'பேசணும்', 'உதவி', 'ஆலோசகர்',
  ],
  'be-kind': [
    '没用', '沒用', '失败', '失敗', '自责', '自責', '怪自己', '讨厌自己', '討厭自己', '不够好', '不夠好', '难过', '難過', '伤心', '傷心', '内疚', '冇用', '唔开心', '唔開心',
    'tak guna', 'tidak berguna', 'gagal', 'salahkan diri', 'benci diri', 'sedih', 'kecewa', 'rasa bersalah', 'malu',
    'தோல்வி', 'குற்ற உணர்வு', 'சோக', 'வருத்த',
    'sian', 'sim tia',
  ],
  stress: [
    '压力', '壓力', '考试', '考試', '功课', '功課', '作业', '作業', '很忙', '好忙', '太忙', '做不完', '做唔完', '工作',
    'stres', 'tertekan', 'tekanan', 'peperiksaan', 'kerja', 'sibuk', 'kerja rumah',
    'மன அழுத்த', 'அழுத்த', 'தேர்வு', 'பரீட்சை', 'வேலை',
    'chiong', 'jialat', 'stress until',
  ],
};
