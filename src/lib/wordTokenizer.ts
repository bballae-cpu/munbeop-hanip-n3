import { ALL_EXTRACTED_VOCAB } from '../data';
import {
  buildKanjiNote,
  CORE_KANA_VOCAB_MAP,
  CoreVocabEntry
} from '../data/vocab/coreVocab';
import {
  ActiveWordPopupPayload,
  GrammarItem,
  GrammarVocab,
  PartOfSpeech
} from '../types/grammar';
import { stripFurigana } from './furiganaParser';

export interface InteractiveWordToken {
  rawMarkup: string;
  surface: string;
  isClickable: boolean;
  wordInfo?: ActiveWordPopupPayload;
}

interface VocabLookupRecord {
  surface: string;
  baseForm: string;
  reading: string;
  pos: PartOfSpeech;
  meaning: string;
  kanjiNote?: string;
  sourceGrammarId?: string;
  kanjiStem?: string;
  readingStem?: string;
  isInflectable: boolean;
}

/**
 * N3 예문에 자주 등장하지만 개별 문법의 5~7개 핵심 어휘 목록에서는 생략될 수 있는
 * 필수 일상 한자어·기초 동사/형용사 보조 사전 (약 185개)
 */
const COMMON_DAILY_KANJI_VOCAB: Omit<
  VocabLookupRecord,
  'surface' | 'kanjiStem' | 'readingStem' | 'isInflectable'
>[] = [
  // 시간·일상 명사
  { baseForm: '今日', reading: 'きょう', pos: '명사', meaning: '오늘' },
  { baseForm: '明日', reading: 'あした', pos: '명사', meaning: '내일' },
  { baseForm: '昨日', reading: 'きのう', pos: '명사', meaning: '어제' },
  { baseForm: '毎日', reading: 'まいにち', pos: '명사', meaning: '매일' },
  { baseForm: '毎朝', reading: 'まいあさ', pos: '명사', meaning: '매일 아침' },
  { baseForm: '毎晩', reading: 'まいばん', pos: '명사', meaning: '매일 밤' },
  { baseForm: '今週', reading: 'こんしゅう', pos: '명사', meaning: '이번 주' },
  { baseForm: '来週', reading: 'らいしゅう', pos: '명사', meaning: '다음 주' },
  { baseForm: '先週', reading: 'せんしゅう', pos: '명사', meaning: '지난주' },
  { baseForm: '今月', reading: 'こんげつ', pos: '명사', meaning: '이번 달' },
  { baseForm: '来月', reading: 'らいげつ', pos: '명사', meaning: '다음 달' },
  { baseForm: '先月', reading: 'せんげつ', pos: '명사', meaning: '지난달' },
  { baseForm: '今年', reading: 'ことし', pos: '명사', meaning: '올해' },
  { baseForm: '来年', reading: 'らいねん', pos: '명사', meaning: '내년' },
  { baseForm: '去年', reading: 'きょねん', pos: '명사', meaning: '작년' },
  { baseForm: '週末', reading: 'しゅうまつ', pos: '명사', meaning: '주말' },
  { baseForm: '時間', reading: 'じかん', pos: '명사', meaning: '시간' },
  { baseForm: '最近', reading: 'さいきん', pos: '명사', meaning: '최근, 요즘' },
  { baseForm: '今', reading: 'いま', pos: '명사', meaning: '지금' },
  { baseForm: '朝', reading: 'あさ', pos: '명사', meaning: '아침' },
  { baseForm: '昼', reading: 'ひる', pos: '명사', meaning: '낮, 점심' },
  { baseForm: '夜', reading: 'よる', pos: '명사', meaning: '밤' },
  { baseForm: '夕方', reading: 'ゆうがた', pos: '명사', meaning: '저녁 무렵' },
  { baseForm: '午前', reading: 'ごぜん', pos: '명사', meaning: '오전' },
  { baseForm: '午後', reading: 'ごご', pos: '명사', meaning: '오후' },

  // 사람·대명사·장소·사물
  { baseForm: '私', reading: 'わたし', pos: '명사', meaning: '나, 저' },
  { baseForm: '僕', reading: 'ぼく', pos: '명사', meaning: '나 (남성 구어)' },
  { baseForm: '彼', reading: 'かれ', pos: '명사', meaning: '그, 남자친구' },
  { baseForm: '彼女', reading: 'かのじょ', pos: '명사', meaning: '그녀, 여자친구' },
  { baseForm: '自分', reading: 'じぶん', pos: '명사', meaning: '자신, 자기' },
  { baseForm: '友達', reading: 'ともだち', pos: '명사', meaning: '친구' },
  { baseForm: '友人', reading: 'ゆうじん', pos: '명사', meaning: '친구, 우인' },
  { baseForm: '先生', reading: 'せんせい', pos: '명사', meaning: '선생님' },
  { baseForm: '学生', reading: 'がくせい', pos: '명사', meaning: '학생' },
  { baseForm: '子供', reading: 'こども', pos: '명사', meaning: '아이, 어린이' },
  { baseForm: '大人', reading: 'おとな', pos: '명사', meaning: '어른' },
  { baseForm: '家族', reading: 'かぞく', pos: '명사', meaning: '가족' },
  { baseForm: '両親', reading: 'りょうしん', pos: '명사', meaning: '부모님' },
  { baseForm: '母', reading: 'はは', pos: '명사', meaning: '어머니' },
  { baseForm: '父', reading: 'ちち', pos: '명사', meaning: '아버지' },
  { baseForm: '兄', reading: 'あに', pos: '명사', meaning: '형, 오빠' },
  { baseForm: '姉', reading: 'あね', pos: '명사', meaning: '누나, 언니' },
  { baseForm: '弟', reading: 'おとうと', pos: '명사', meaning: '남동생' },
  { baseForm: '妹', reading: 'いもうと', pos: '명사', meaning: '여동생' },
  { baseForm: '先輩', reading: 'せんぱい', pos: '명사', meaning: '선배' },
  { baseForm: '後輩', reading: 'こうはい', pos: '명사', meaning: '후배' },
  { baseForm: '上司', reading: 'じょうし', pos: '명사', meaning: '상사' },
  { baseForm: '部長', reading: 'ぶちょう', pos: '명사', meaning: '부장' },
  { baseForm: '社長', reading: 'しゃちょう', pos: '명사', meaning: '사장' },
  { baseForm: 'お客様', reading: 'おきゃくさま', pos: '명사', meaning: '손님, 고객님' },
  { baseForm: '人', reading: 'ひと', pos: '명사', meaning: '사람' },
  { baseForm: '皆', reading: 'みんな', pos: '명사', meaning: '모두, 다들' },
  { baseForm: '誰', reading: 'だれ', pos: '명사', meaning: '누구' },
  { baseForm: '何', reading: 'なに', pos: '명사', meaning: '무엇' },
  { baseForm: '家', reading: 'いえ', pos: '명사', meaning: '집' },
  { baseForm: '部屋', reading: 'へや', pos: '명사', meaning: '방' },
  { baseForm: '会社', reading: 'かいしゃ', pos: '명사', meaning: '회사' },
  { baseForm: '仕事', reading: 'しごと', pos: '명사', meaning: '일, 업무, 직업' },
  { baseForm: '学校', reading: 'がっこう', pos: '명사', meaning: '학교' },
  { baseForm: '大学', reading: 'だいがく', pos: '명사', meaning: '대학교' },
  { baseForm: '駅', reading: 'えき', pos: '명사', meaning: '역' },
  { baseForm: '電車', reading: 'でんしゃ', pos: '명사', meaning: '전철' },
  { baseForm: '車', reading: 'くるま', pos: '명사', meaning: '자동차' },
  { baseForm: '店', reading: 'みせ', pos: '명사', meaning: '가게' },
  { baseForm: '病院', reading: 'びょういん', pos: '명사', meaning: '병원' },
  { baseForm: '日本', reading: 'にほん', pos: '명사', meaning: '일본' },
  { baseForm: '日本語', reading: 'にほんご', pos: '명사', meaning: '일본어' },
  { baseForm: '英語', reading: 'えいご', pos: '명사', meaning: '영어' },
  { baseForm: '韓国', reading: 'かんこく', pos: '명사', meaning: '한국' },
  { baseForm: '東京', reading: 'とうきょう', pos: '명사', meaning: '도쿄' },
  { baseForm: '雨', reading: 'あめ', pos: '명사', meaning: '비' },
  { baseForm: '雪', reading: 'ゆき', pos: '명사', meaning: '눈' },
  { baseForm: '風', reading: 'かぜ', pos: '명사', meaning: '바람' },
  { baseForm: '天気', reading: 'てんき', pos: '명사', meaning: '날씨' },
  { baseForm: '風邪', reading: 'かぜ', pos: '명사', meaning: '감기' },
  { baseForm: '薬', reading: 'くすり', pos: '명사', meaning: '약' },
  { baseForm: '体', reading: 'からだ', pos: '명사', meaning: '몸, 신체' },
  { baseForm: '頭', reading: 'あたま', pos: '명사', meaning: '머리' },
  { baseForm: '目', reading: 'め', pos: '명사', meaning: '눈' },
  { baseForm: '声', reading: 'こえ', pos: '명사', meaning: '목소리, 소리' },
  { baseForm: '顔', reading: 'かお', pos: '명사', meaning: '얼굴' },
  { baseForm: '手', reading: 'て', pos: '명사', meaning: '손' },
  { baseForm: '足', reading: 'あし', pos: '명사', meaning: '발, 다리' },
  { baseForm: '心', reading: 'こころ', pos: '명사', meaning: '마음' },
  { baseForm: '気持ち', reading: 'きもち', pos: '명사', meaning: '기분, 마음' },
  { baseForm: '気分', reading: 'きぶん', pos: '명사', meaning: '기분, 컨디션' },
  { baseForm: 'お金', reading: 'おかね', pos: '명사', meaning: '돈' },
  { baseForm: '金', reading: 'かね', pos: '명사', meaning: '돈, 금' },
  { baseForm: '財布', reading: 'さいふ', pos: '명사', meaning: '지갑' },
  { baseForm: '傘', reading: 'かさ', pos: '명사', meaning: '우산' },
  { baseForm: '本', reading: 'ほん', pos: '명사', meaning: '책' },
  { baseForm: '映画', reading: 'えいが', pos: '명사', meaning: '영화' },
  { baseForm: '音楽', reading: 'おんがく', pos: '명사', meaning: '음악' },
  { baseForm: '写真', reading: 'しゃしん', pos: '명사', meaning: '사진' },
  { baseForm: '料理', reading: 'りょうり', pos: '명사', meaning: '요리' },
  { baseForm: '食事', reading: 'しょくじ', pos: '명사', meaning: '식사' },
  { baseForm: 'ご飯', reading: 'ごはん', pos: '명사', meaning: '밥, 식사' },
  { baseForm: '水', reading: 'みず', pos: '명사', meaning: '물' },
  { baseForm: 'お酒', reading: 'おさけ', pos: '명사', meaning: '술' },
  { baseForm: '電話', reading: 'でんわ', pos: '명사', meaning: '전화' },
  { baseForm: '勉強', reading: 'べんきょう', pos: '명사', meaning: '공부' },
  { baseForm: '試験', reading: 'しけん', pos: '명사', meaning: '시험' },
  { baseForm: '合格', reading: 'ごうかく', pos: '명사', meaning: '합격' },
  { baseForm: '試合', reading: 'しあい', pos: '명사', meaning: '시합, 경기' },
  { baseForm: '会議', reading: 'かいぎ', pos: '명사', meaning: '회의' },
  { baseForm: '旅行', reading: 'りょこう', pos: '명사', meaning: '여행' },
  { baseForm: '約束', reading: 'やくそく', pos: '명사', meaning: '약속' },
  { baseForm: '準備', reading: 'じゅんび', pos: '명사', meaning: '준비' },
  { baseForm: '連絡', reading: 'れんらく', pos: '명사', meaning: '연락' },
  { baseForm: '相談', reading: 'そうだん', pos: '명사', meaning: '상담, 상의' },
  { baseForm: '説明', reading: 'せつめい', pos: '명사', meaning: '설명' },
  { baseForm: '練習', reading: 'れんしゅう', pos: '명사', meaning: '연습' },
  { baseForm: '運動', reading: 'うんどう', pos: '명사', meaning: '운동' },
  { baseForm: '散歩', reading: 'さんぽ', pos: '명사', meaning: '산책' },
  { baseForm: '買い物', reading: 'かいもの', pos: '명사', meaning: '쇼핑, 장보기' },
  { baseForm: '掃除', reading: 'そうじ', pos: '명사', meaning: '청소' },
  { baseForm: '洗濯', reading: 'せんたく', pos: '명사', meaning: '세탁, 빨래' },
  { baseForm: '遅刻', reading: 'ちこく', pos: '명사', meaning: '지각' },
  { baseForm: '失敗', reading: 'しっぱい', pos: '명사', meaning: '실패' },
  { baseForm: '成功', reading: 'せいこう', pos: '명사', meaning: '성공' },
  { baseForm: '努力', reading: 'どりょく', pos: '명사', meaning: '노력' },
  { baseForm: '心配', reading: 'しんぱい', pos: '명사', meaning: '걱정' },
  { baseForm: '安心', reading: 'あんしん', pos: '명사', meaning: '안심' },
  { baseForm: '注意', reading: 'ちゅうい', pos: '명사', meaning: '주의' },
  { baseForm: '問題', reading: 'もんだい', pos: '명사', meaning: '문제' },
  { baseForm: '理由', reading: 'りゆう', pos: '명사', meaning: '이유' },
  { baseForm: '原因', reading: 'げんいん', pos: '명사', meaning: '원인' },
  { baseForm: '結果', reading: 'けっか', pos: '명사', meaning: '결과' },
  { baseForm: '予定', reading: 'よてい', pos: '명사', meaning: '예정' },
  { baseForm: '都合', reading: 'つごう', pos: '명사', meaning: '형편, 사정' },
  { baseForm: '本当', reading: 'ほんとう', pos: '명사', meaning: '정말, 진짜' },
  { baseForm: '全部', reading: 'ぜんぶ', pos: '명사', meaning: '전부, 모두' },
  { baseForm: '一人', reading: 'ひとり', pos: '명사', meaning: '혼자, 한 사람' },
  { baseForm: '二人', reading: 'ふたり', pos: '명사', meaning: '두 사람, 둘' },
  { baseForm: '一緒', reading: 'いっしょ', pos: '명사', meaning: '함께, 같이' },

  // な형용사·부사
  { baseForm: '大変', reading: 'たいへん', pos: 'な형용사', meaning: '힘듦, 큰일 / 매우' },
  { baseForm: '大切', reading: 'たいせつ', pos: 'な형용사', meaning: '소중함, 중요함' },
  { baseForm: '大事', reading: 'だいじ', pos: 'な형용사', meaning: '중요함, 소중함' },
  { baseForm: '大好き', reading: 'だいすき', pos: 'な형용사', meaning: '매우 좋아함' },
  { baseForm: '好き', reading: 'すき', pos: 'な형용사', meaning: '좋아함' },
  { baseForm: '嫌い', reading: 'きらい', pos: 'な형용사', meaning: '싫어함' },
  { baseForm: '上手', reading: 'じょうず', pos: 'な형용사', meaning: '능숙함, 잘함' },
  { baseForm: '下手', reading: 'へた', pos: 'な형용사', meaning: '서투름, 못함' },
  { baseForm: '得意', reading: 'とくい', pos: 'な형용사', meaning: '자신 있음, 잘함' },
  { baseForm: '苦手', reading: 'にがて', pos: 'な형용사', meaning: '서투름, 껄끄러움' },
  { baseForm: '便利', reading: 'べんり', pos: 'な형용사', meaning: '편리함' },
  { baseForm: '不便', reading: 'ふべん', pos: 'な형용사', meaning: '불편함' },
  { baseForm: '静か', reading: 'しずか', pos: 'な형용사', meaning: '조용함' },
  { baseForm: '元気', reading: 'げんき', pos: 'な형용사', meaning: '건강함, 기운참' },
  { baseForm: '有名', reading: 'ゆうめい', pos: 'な형용사', meaning: '유명함' },
  { baseForm: '親切', reading: 'しんせつ', pos: 'な형용사', meaning: '친절함' },
  { baseForm: '丁寧', reading: 'ていねい', pos: 'な형용사', meaning: '정중함, 꼼꼼함' },
  { baseForm: '真面目', reading: 'まじめ', pos: 'な형용사', meaning: '성실함, 진지함' },
  { baseForm: '残念', reading: 'ざんねん', pos: 'な형용사', meaning: '아쉬움, 유감스러움' },
  { baseForm: '無理', reading: 'むり', pos: 'な형용사', meaning: '무리, 불가능함' },
  { baseForm: '無駄', reading: 'むだ', pos: 'な형용사', meaning: '헛됨, 낭비' },
  { baseForm: '無事', reading: 'ぶじ', pos: 'な형용사', meaning: '무사함, 탈 없음' },
  { baseForm: '簡単', reading: 'かんたん', pos: 'な형용사', meaning: '간단함, 쉬움' },
  { baseForm: '複雑', reading: 'ふくざつ', pos: 'な형용사', meaning: '복잡함' },
  { baseForm: '必要', reading: 'ひつよう', pos: 'な형용사', meaning: '필요함' },
  { baseForm: '特別', reading: 'とくべつ', pos: 'な형용사', meaning: '특별함' },
  { baseForm: '普通', reading: 'ふつう', pos: 'な형용사', meaning: '보통, 평범함' },
  { baseForm: '絶対', reading: 'ぜったい', pos: '부사', meaning: '절대, 반드시' },
  { baseForm: '特に', reading: 'とくに', pos: '부사', meaning: '특히' },
  { baseForm: '急に', reading: 'きゅうに', pos: '부사', meaning: '갑자기' },
  { baseForm: '本当に', reading: 'ほんとうに', pos: '부사', meaning: '정말로, 진짜로' },

  // 핵심 동사
  { baseForm: '食べる', reading: 'たべる', pos: '1단동사(2류)', meaning: '먹다' },
  { baseForm: '飲む', reading: 'のむ', pos: '5단동사(1류)', meaning: '마시다' },
  { baseForm: '見る', reading: 'みる', pos: '1단동사(2류)', meaning: '보다' },
  { baseForm: '聞く', reading: 'きく', pos: '5단동사(1류)', meaning: '듣다, 묻다' },
  { baseForm: '言う', reading: 'いう', pos: '5단동사(1류)', meaning: '말하다' },
  { baseForm: '話す', reading: 'はなす', pos: '5단동사(1류)', meaning: '이야기하다, 말하다' },
  { baseForm: '書く', reading: 'かく', pos: '5단동사(1류)', meaning: '쓰다, 적다' },
  { baseForm: '読む', reading: 'よむ', pos: '5단동사(1류)', meaning: '읽다' },
  { baseForm: '買う', reading: 'かう', pos: '5단동사(1류)', meaning: '사다' },
  { baseForm: '売る', reading: 'うる', pos: '5단동사(1류)', meaning: '팔다' },
  { baseForm: '行く', reading: 'いく', pos: '5단동사(1류)', meaning: '가다' },
  { baseForm: '来る', reading: 'くる', pos: '불규칙동사(3류)', meaning: '오다' },
  { baseForm: '帰る', reading: 'かえる', pos: '5단동사(1류)', meaning: '돌아가다, 귀가하다' },
  { baseForm: '出る', reading: 'でる', pos: '1단동사(2류)', meaning: '나가다, 나오다, 출석하다' },
  { baseForm: '入る', reading: 'はいる', pos: '5단동사(1류)', meaning: '들어가다, 들어오다' },
  { baseForm: '入れる', reading: 'いれる', pos: '1단동사(2류)', meaning: '넣다' },
  { baseForm: '待つ', reading: 'まつ', pos: '5단동사(1류)', meaning: '기다리다' },
  { baseForm: '持つ', reading: 'もつ', pos: '5단동사(1류)', meaning: '가지다, 들다' },
  { baseForm: '使う', reading: 'つかう', pos: '5단동사(1류)', meaning: '사용하다, 쓰다' },
  { baseForm: '作る', reading: 'つくる', pos: '5단동사(1류)', meaning: '만들다' },
  { baseForm: '知る', reading: 'しる', pos: '5단동사(1류)', meaning: '알다' },
  { baseForm: '分かる', reading: 'わかる', pos: '5단동사(1류)', meaning: '알다, 이해하다' },
  { baseForm: '思う', reading: 'おもう', pos: '5단동사(1류)', meaning: '생각하다' },
  { baseForm: '考える', reading: 'かんがえる', pos: '1단동사(2류)', meaning: '생각하다, 고민하다' },
  { baseForm: '忘れる', reading: 'わすれる', pos: '1단동사(2류)', meaning: '잊다, 잊어버리다' },
  { baseForm: '覚える', reading: 'おぼえる', pos: '1단동사(2류)', meaning: '외우다, 기억하다' },
  { baseForm: '寝る', reading: 'ねる', pos: '1단동사(2류)', meaning: '자다' },
  { baseForm: '起きる', reading: 'おきる', pos: '1단동사(2류)', meaning: '일어나다, 발생하다' },
  { baseForm: '働く', reading: 'はたらく', pos: '5단동사(1류)', meaning: '일하다' },
  { baseForm: '休む', reading: 'やすむ', pos: '5단동사(1류)', meaning: '쉬다, 결석하다' },
  { baseForm: '急ぐ', reading: 'いそぐ', pos: '5단동사(1류)', meaning: '서두르다' },
  { baseForm: '遅れる', reading: 'おくれる', pos: '1단동사(2류)', meaning: '늦다, 지연되다' },
  { baseForm: '疲れる', reading: 'つかれる', pos: '1단동사(2류)', meaning: '피곤해지다, 지치다' },
  { baseForm: '終わる', reading: 'おわる', pos: '5단동사(1류)', meaning: '끝나다' },
  { baseForm: '始まる', reading: 'はじまる', pos: '5단동사(1류)', meaning: '시작되다' },
  { baseForm: '始める', reading: 'はじめる', pos: '1단동사(2류)', meaning: '시작하다' },
  { baseForm: '決まる', reading: 'きまる', pos: '5단동사(1류)', meaning: '결정되다, 정해지다' },
  { baseForm: '決める', reading: 'きめる', pos: '1단동사(2류)', meaning: '결정하다, 정하다' },
  { baseForm: '変わる', reading: 'かわる', pos: '5단동사(1류)', meaning: '바뀌다, 변하다' },
  { baseForm: '変える', reading: 'かえる', pos: '1단동사(2류)', meaning: '바꾸다, 변경하다' },
  { baseForm: '増える', reading: 'ふえる', pos: '1단동사(2류)', meaning: '늘다, 증가하다' },
  { baseForm: '減る', reading: 'へる', pos: '5단동사(1류)', meaning: '줄다, 감소하다' },
  { baseForm: '降る', reading: 'ふる', pos: '5단동사(1류)', meaning: '(비·눈이) 내리다' },
  { baseForm: '降りる', reading: 'おりる', pos: '1단동사(2류)', meaning: '(탈것에서) 내리다' },
  { baseForm: '乗る', reading: 'のる', pos: '5단동사(1류)', meaning: '타다' },
  { baseForm: '止む', reading: 'やむ', pos: '5단동사(1류)', meaning: '(비·바람이) 그치다' },
  { baseForm: '止まる', reading: 'とまる', pos: '5단동사(1류)', meaning: '멈추다, 정지하다' },
  { baseForm: '開く', reading: 'あく', pos: '5단동사(1류)', meaning: '열리다' },
  { baseForm: '開ける', reading: 'あける', pos: '1단동사(2류)', meaning: '열다' },
  { baseForm: '閉まる', reading: 'しまる', pos: '5단동사(1류)', meaning: '닫히다' },
  { baseForm: '閉める', reading: 'しめる', pos: '1단동사(2류)', meaning: '닫다' },
  { baseForm: '歩く', reading: 'あるく', pos: '5단동사(1류)', meaning: '걷다' },
  { baseForm: '走る', reading: 'はしる', pos: '5단동사(1류)', meaning: '달리다' },
  { baseForm: '会う', reading: 'あう', pos: '5단동사(1류)', meaning: '만나다' },
  { baseForm: '遊ぶ', reading: 'あそぶ', pos: '5단동사(1류)', meaning: '놀다' },
  { baseForm: '撮る', reading: 'とる', pos: '5단동사(1류)', meaning: '(사진·영상을) 찍다' },
  { baseForm: '取る', reading: 'とる', pos: '5단동사(1류)', meaning: '집다, 취하다, 따다' },
  { baseForm: '着る', reading: 'きる', pos: '1단동사(2류)', meaning: '(상의를) 입다' },
  { baseForm: '着く', reading: 'つく', pos: '5단동사(1류)', meaning: '도착하다' },
  { baseForm: '住む', reading: 'すむ', pos: '5단동사(1류)', meaning: '살다, 거주하다' },
  { baseForm: '済む', reading: 'すむ', pos: '5단동사(1류)', meaning: '끝나다, 해결되다' },
  { baseForm: '頼む', reading: 'たのむ', pos: '5단동사(1류)', meaning: '부탁하다, 주문하다' },
  { baseForm: '助ける', reading: 'たすける', pos: '1단동사(2류)', meaning: '돕다, 구하다' },
  { baseForm: '助かる', reading: 'たすかる', pos: '5단동사(1류)', meaning: '도움이 되다, 살다' },
  { baseForm: '困る', reading: 'こまる', pos: '5단동사(1류)', meaning: '곤란하다, 난처하다' },
  { baseForm: '怒る', reading: 'おこる', pos: '5단동사(1류)', meaning: '화내다' },
  { baseForm: '笑う', reading: 'わらう', pos: '5단동사(1류)', meaning: '웃다' },
  { baseForm: '泣く', reading: 'なく', pos: '5단동사(1류)', meaning: '울다' },

  // 핵심 い형용사
  { baseForm: '高い', reading: 'たかい', pos: 'い형용사', meaning: '높다, 비싸다' },
  { baseForm: '安い', reading: 'やすい', pos: 'い형용사', meaning: '싸다, 저렴하다' },
  { baseForm: '多い', reading: 'おおい', pos: 'い형용사', meaning: '많다' },
  { baseForm: '少ない', reading: 'すくない', pos: 'い형용사', meaning: '적다' },
  { baseForm: '早い', reading: 'はやい', pos: 'い형용사', meaning: '(시간이) 이르다, 빠르다' },
  { baseForm: '速い', reading: 'はやい', pos: 'い형용사', meaning: '(속도가) 빠르다' },
  { baseForm: '遅い', reading: 'おそい', pos: 'い형용사', meaning: '늦다, 느리다' },
  { baseForm: '忙しい', reading: 'いそがしい', pos: 'い형용사', meaning: '바쁘다' },
  { baseForm: '難しい', reading: 'むずかしい', pos: 'い형용사', meaning: '어렵다' },
  { baseForm: '優しい', reading: 'やさしい', pos: 'い형용사', meaning: '상냥하다, 다정하다' },
  { baseForm: '楽しい', reading: 'たのしい', pos: 'い형용사', meaning: '즐겁다' },
  { baseForm: '嬉しい', reading: 'うれしい', pos: 'い형용사', meaning: '기쁘다' },
  { baseForm: '悲しい', reading: 'かなしい', pos: 'い형용사', meaning: '슬프다' },
  { baseForm: '眠い', reading: 'ねむい', pos: 'い형용사', meaning: '졸리다' },
  { baseForm: '暑い', reading: 'あつい', pos: 'い형용사', meaning: '(날씨가) 덥다' },
  { baseForm: '寒い', reading: 'さむい', pos: 'い형용사', meaning: '(날씨가) 춥다' },
  { baseForm: '熱い', reading: 'あつい', pos: 'い형용사', meaning: '(온도가) 뜨겁다' },
  { baseForm: '冷たい', reading: 'つめたい', pos: 'い형용사', meaning: '차갑다' },
  { baseForm: '新しい', reading: 'あたらしい', pos: 'い형용사', meaning: '새롭다' },
  { baseForm: '古い', reading: 'ふるい', pos: 'い형용사', meaning: '오래되다, 낡다' },
  { baseForm: '良い', reading: 'よい', pos: 'い형용사', meaning: '좋다' },
  { baseForm: '悪い', reading: 'わるい', pos: 'い형용사', meaning: '나쁘다' },
  { baseForm: '大きい', reading: 'おおきい', pos: 'い형용사', meaning: '크다' },
  { baseForm: '小さい', reading: 'ちいさい', pos: 'い형용사', meaning: '작다' },
  { baseForm: '長い', reading: 'ながい', pos: 'い형용사', meaning: '길다' },
  { baseForm: '短い', reading: 'みじかい', pos: 'い형용사', meaning: '짧다' },
  { baseForm: '近い', reading: 'ちかい', pos: 'い형용사', meaning: '가깝다' },
  { baseForm: '遠い', reading: 'とおい', pos: 'い형용사', meaning: '멀다' },
  { baseForm: '強い', reading: 'つよい', pos: 'い형용사', meaning: '강하다, 세다' },
  { baseForm: '弱い', reading: 'よわい', pos: 'い형용사', meaning: '약하다' },
  { baseForm: '若い', reading: 'わかい', pos: 'い형용사', meaning: '젊다' },
  { baseForm: '危ない', reading: 'あぶない', pos: 'い형용사', meaning: '위험하다' },
  { baseForm: '痛い', reading: 'いたい', pos: 'い형용사', meaning: '아프다' },
  { baseForm: '辛い', reading: 'つらい', pos: 'い형용사', meaning: '괴롭다, 힘들다 / 맵다' }
];

const KANJI_TEST_REGEX = /[\u4e00-\u9faf\u3400-\u4dbf]/;
const HIRAGANA_CHAR_REGEX = /^[\u3041-\u3096]$/;
const KATAKANA_WORD_REGEX = /^[\u30a1-\u30fc]+$/;

function extractReadingFromMarkup(markup: string): string {
  return markup.replace(/\[([^\[\]|]+)\|([^\[\]|]+)\]/g, '$2');
}

function buildLookupRecord(
  v: GrammarVocab & { sourceGrammarId?: string },
  defaultGrammarId?: string
): VocabLookupRecord {
  const baseForm = v.baseForm.trim();
  const reading = v.reading.trim();
  const isInflectable =
    v.pos === '5단동사(1류)' ||
    v.pos === '1단동사(2류)' ||
    v.pos === '불규칙동사(3류)' ||
    v.pos === 'い형용사';

  let kanjiStem: string | undefined;
  let readingStem: string | undefined;

  if (KANJI_TEST_REGEX.test(baseForm)) {
    // baseForm 끝의 히라가나(오쿠리가나) 길이를 계산하여 어간 추출
    let trailingKanaCount = 0;
    for (let i = baseForm.length - 1; i >= 0; i--) {
      if (HIRAGANA_CHAR_REGEX.test(baseForm[i])) {
        trailingKanaCount += 1;
      } else {
        break;
      }
    }

    if (trailingKanaCount > 0 && trailingKanaCount < baseForm.length) {
      kanjiStem = baseForm.slice(0, baseForm.length - trailingKanaCount);
      if (reading.length > trailingKanaCount) {
        readingStem = reading.slice(0, reading.length - trailingKanaCount);
      } else {
        readingStem = reading.slice(0, 1);
      }
    }
  }

  return {
    surface: v.surface.trim(),
    baseForm,
    reading,
    pos: v.pos,
    meaning: v.meaning,
    kanjiNote: v.kanjiNote || buildKanjiNote(baseForm),
    sourceGrammarId: v.sourceGrammarId ?? defaultGrammarId,
    kanjiStem,
    readingStem,
    isInflectable
  };
}

interface GlobalVocabIndex {
  bySurface: Map<string, VocabLookupRecord>;
  byBaseForm: Map<string, VocabLookupRecord>;
  stemList: VocabLookupRecord[];
}

let cachedGlobalIndex: GlobalVocabIndex | null = null;

function getGlobalVocabIndex(): GlobalVocabIndex {
  if (cachedGlobalIndex) {
    return cachedGlobalIndex;
  }

  const bySurface = new Map<string, VocabLookupRecord>();
  const byBaseForm = new Map<string, VocabLookupRecord>();
  const stemList: VocabLookupRecord[] = [];

  for (const item of ALL_EXTRACTED_VOCAB) {
    const rec = buildLookupRecord(item, item.sourceGrammarId);
    if (!bySurface.has(rec.surface)) {
      bySurface.set(rec.surface, rec);
    }
    if (!byBaseForm.has(rec.baseForm)) {
      byBaseForm.set(rec.baseForm, rec);
    }
    if (rec.kanjiStem) {
      stemList.push(rec);
    }
  }

  for (const item of COMMON_DAILY_KANJI_VOCAB) {
    const rec = buildLookupRecord({ ...item, surface: item.baseForm });
    if (!bySurface.has(rec.surface)) {
      bySurface.set(rec.surface, rec);
    }
    if (!byBaseForm.has(rec.baseForm)) {
      byBaseForm.set(rec.baseForm, rec);
    }
    if (rec.kanjiStem) {
      stemList.push(rec);
    }
  }

  // 긴 한자 어간이 먼저 매칭되도록 내림차순 정렬
  stemList.sort((a, b) => (b.kanjiStem?.length ?? 0) - (a.kanjiStem?.length ?? 0));

  cachedGlobalIndex = { bySurface, byBaseForm, stemList };
  return cachedGlobalIndex;
}

function matchStemRecord(
  candidates: VocabLookupRecord[],
  cleanSurface: string,
  cleanReading: string,
  hasExplicitReading: boolean
): VocabLookupRecord | undefined {
  const strippedHonorificSurface =
    cleanSurface.length > 1 && (cleanSurface.startsWith('お') || cleanSurface.startsWith('ご'))
      ? cleanSurface.slice(1)
      : cleanSurface;
  const strippedHonorificReading =
    cleanReading.length > 1 && (cleanReading.startsWith('お') || cleanReading.startsWith('ご'))
      ? cleanReading.slice(1)
      : cleanReading;

  for (const rec of candidates) {
    if (!rec.kanjiStem) continue;

    for (const [surf, read] of [
      [cleanSurface, cleanReading],
      [strippedHonorificSurface, strippedHonorificReading]
    ]) {
      if (!surf.startsWith(rec.kanjiStem)) continue;

      const remainder = surf.slice(rec.kanjiStem.length);
      // 어간 뒤에는 히라가나 활용 어미만 와야 함 (다른 한자가 이어지는 복합명사 오매칭 방지)
      if (remainder && !/^[\u3041-\u3096ー]+$/.test(remainder)) {
        continue;
      }

      if (hasExplicitReading && rec.readingStem && read) {
        if (!read.startsWith(rec.readingStem)) {
          continue;
        }
      }

      return rec;
    }
  }

  return undefined;
}

/**
 * 사전에 등록되지 않은 새로운 한자 어절이 등장했을 때 활용 어미로부터 기본형·품사·뜻을 추론합니다.
 */
function inferFallbackWordDetails(
  cleanSurface: string,
  cleanReading: string,
  contextGrammar?: GrammarItem
): Omit<ActiveWordPopupPayload, 'exampleSentence' | 'exampleTranslation'> {
  let baseForm = cleanSurface;
  let reading = cleanReading || cleanSurface;
  let pos: PartOfSpeech = '명사';

  if (KATAKANA_WORD_REGEX.test(cleanSurface)) {
    pos = '명사';
  } else if (KANJI_TEST_REGEX.test(cleanSurface)) {
    // 뒤에 붙은 활용 어미 패턴으로 품사 및 기본형 복원 시도
    const iAdjEndings: [string, string][] = [
      ['くなかった', 'い'],
      ['かった', 'い'],
      ['くない', 'い'],
      ['くて', 'い'],
      ['ければ', 'い']
    ];
    let matchedAdj = false;
    for (const [ending, rep] of iAdjEndings) {
      if (cleanSurface.endsWith(ending) && cleanSurface.length > ending.length) {
        baseForm = cleanSurface.slice(0, -ending.length) + rep;
        reading = reading.endsWith(ending) ? reading.slice(0, -ending.length) + rep : reading;
        pos = 'い형용사';
        matchedAdj = true;
        break;
      }
    }

    if (!matchedAdj) {
      if (cleanSurface.endsWith('しい') || (cleanSurface.endsWith('い') && HIRAGANA_CHAR_REGEX.test(cleanSurface[cleanSurface.length - 1]) && KANJI_TEST_REGEX.test(cleanSurface[cleanSurface.length - 2] ?? ''))) {
        pos = 'い형용사';
      } else if (
        /(?:ました|ません|ます|なかった|ない|られる|れる|させる|ている|ていた|て|た|だ|う|く|ぐ|す|つ|ぬ|ぶ|む|る)$/.test(
          cleanSurface
        ) &&
        HIRAGANA_CHAR_REGEX.test(cleanSurface[cleanSurface.length - 1])
      ) {
        pos = '5단동사(1류)';
      } else if (cleanSurface.endsWith('に') && cleanSurface.length > 1) {
        baseForm = cleanSurface.slice(0, -1);
        reading = reading.endsWith('に') ? reading.slice(0, -1) : reading;
        pos = '부사';
      } else if (cleanSurface.endsWith('な') && cleanSurface.length > 1) {
        baseForm = cleanSurface.slice(0, -1);
        reading = reading.endsWith('な') ? reading.slice(0, -1) : reading;
        pos = 'な형용사';
      }
    }
  } else {
    pos = '표현';
  }

  const kanjiNote = buildKanjiNote(baseForm) ?? buildKanjiNote(cleanSurface);
  const meaning = kanjiNote
    ? `한자 어휘 (${kanjiNote})`
    : '예문 등장 어휘 (뜻을 직접 편집해 저장할 수 있어요)';

  return {
    surface: cleanSurface,
    baseForm,
    reading,
    pos,
    meaning,
    kanjiNote,
    sourceGrammarId: contextGrammar?.id
  };
}

/**
 * 단어 표면형(및 후리가나 읽기 힌트, 문맥 문법)을 바탕으로
 * 품사·원형·읽기·한국어 뜻·한자 훈음 정보를 조회합니다.
 */
export function lookupWordDetails(
  surface: string,
  readingHint?: string,
  contextGrammar?: GrammarItem
): Omit<ActiveWordPopupPayload, 'exampleSentence' | 'exampleTranslation'> {
  const cleanSurface = stripFurigana(surface).trim();
  const inferredReadingFromSurface =
    surface.includes('[') && surface.includes('|') ? extractReadingFromMarkup(surface).trim() : '';
  const cleanReading = (readingHint ? extractReadingFromMarkup(readingHint).trim() : '') || inferredReadingFromSurface;
  const hasExplicitReading = Boolean(cleanReading && cleanReading !== cleanSurface);

  // 1. 현재 문법의 전용 vocab 배열 우선 대조
  if (contextGrammar?.vocab && contextGrammar.vocab.length > 0) {
    const contextRecords = contextGrammar.vocab.map((v) => buildLookupRecord(v, contextGrammar.id));

    const exactContext = contextRecords.find(
      (r) =>
        (r.surface === cleanSurface || r.baseForm === cleanSurface) &&
        (!hasExplicitReading || r.reading === cleanReading || r.surface === cleanSurface)
    );
    if (exactContext) {
      return {
        surface: cleanSurface,
        baseForm: exactContext.baseForm,
        reading: exactContext.reading,
        pos: exactContext.pos,
        meaning: exactContext.meaning,
        kanjiNote: exactContext.kanjiNote || buildKanjiNote(exactContext.baseForm),
        sourceGrammarId: contextGrammar.id
      };
    }

    const stemContext = matchStemRecord(contextRecords, cleanSurface, cleanReading, hasExplicitReading);
    if (stemContext) {
      return {
        surface: cleanSurface,
        baseForm: stemContext.baseForm,
        reading: stemContext.reading,
        pos: stemContext.pos,
        meaning: stemContext.meaning,
        kanjiNote: stemContext.kanjiNote || buildKanjiNote(stemContext.baseForm),
        sourceGrammarId: contextGrammar.id
      };
    }
  }

  // 2. 전체 N3 예문 추출 어휘 + 일상 한자어 인덱스 대조
  const globalIdx = getGlobalVocabIndex();

  const candidatesForSurface: string[] = [cleanSurface];
  if (cleanSurface.length > 1 && (cleanSurface.startsWith('お') || cleanSurface.startsWith('ご'))) {
    candidatesForSurface.push(cleanSurface.slice(1));
  }

  for (const candidate of candidatesForSurface) {
    const exactBySurface = globalIdx.bySurface.get(candidate);
    if (exactBySurface && (!hasExplicitReading || !KANJI_TEST_REGEX.test(candidate) || exactBySurface.reading === cleanReading || candidate !== exactBySurface.baseForm)) {
      return {
        surface: cleanSurface,
        baseForm: exactBySurface.baseForm,
        reading: exactBySurface.reading,
        pos: exactBySurface.pos,
        meaning: exactBySurface.meaning,
        kanjiNote: exactBySurface.kanjiNote || buildKanjiNote(exactBySurface.baseForm),
        sourceGrammarId: contextGrammar?.id ?? exactBySurface.sourceGrammarId
      };
    }

    const exactByBase = globalIdx.byBaseForm.get(candidate);
    if (exactByBase && (!hasExplicitReading || exactByBase.reading === cleanReading || cleanReading.endsWith(exactByBase.reading))) {
      return {
        surface: cleanSurface,
        baseForm: exactByBase.baseForm,
        reading: exactByBase.reading,
        pos: exactByBase.pos,
        meaning: exactByBase.meaning,
        kanjiNote: exactByBase.kanjiNote || buildKanjiNote(exactByBase.baseForm),
        sourceGrammarId: contextGrammar?.id ?? exactByBase.sourceGrammarId
      };
    }
  }

  // 3. 순수 히라가나/가타카나 코어 사전 대조
  const kanaEntry: CoreVocabEntry | undefined = CORE_KANA_VOCAB_MAP[cleanSurface];
  if (kanaEntry) {
    return {
      surface: cleanSurface,
      baseForm: kanaEntry.baseForm,
      reading: kanaEntry.reading,
      pos: kanaEntry.pos,
      meaning: kanaEntry.meaning,
      kanjiNote: buildKanjiNote(kanaEntry.baseForm),
      sourceGrammarId: contextGrammar?.id
    };
  }

  // 4. 한자 어간 + 오쿠리가나 활용형 매칭
  if (KANJI_TEST_REGEX.test(cleanSurface)) {
    const stemGlobal = matchStemRecord(
      globalIdx.stemList,
      cleanSurface,
      cleanReading,
      hasExplicitReading
    );
    if (stemGlobal) {
      return {
        surface: cleanSurface,
        baseForm: stemGlobal.baseForm,
        reading: stemGlobal.reading,
        pos: stemGlobal.pos,
        meaning: stemGlobal.meaning,
        kanjiNote: stemGlobal.kanjiNote || buildKanjiNote(stemGlobal.baseForm),
        sourceGrammarId: contextGrammar?.id ?? stemGlobal.sourceGrammarId
      };
    }
  }

  // 5. 미등록 어휘 안전 폴백 (한자 훈·음 자동 합성)
  return inferFallbackWordDetails(cleanSurface, cleanReading, contextGrammar);
}

// --- 문장 단위 인터랙티브 토크나이저 ---

interface SentenceAtom {
  raw: string;
  surface: string;
  reading: string;
  kind: 'ruby' | 'blank' | 'punct' | 'char';
}

const ATOM_TOKENIZER_REGEX =
  /(\[[^\[\]|]+\|[^\[\]|]+\])|(_{2,}|＿{2,})|([。、！？!?.,・「」『』（）()〜～~\s\u3000…]+)/g;

function splitIntoAtoms(markupText: string): SentenceAtom[] {
  const atoms: SentenceAtom[] = [];
  let lastIndex = 0;
  const regex = new RegExp(ATOM_TOKENIZER_REGEX.source, 'g');
  let match: RegExpExecArray | null;

  const pushPlainChars = (plain: string) => {
    for (const ch of plain) {
      atoms.push({
        raw: ch,
        surface: ch,
        reading: ch,
        kind: 'char'
      });
    }
  };

  while ((match = regex.exec(markupText)) !== null) {
    if (match.index > lastIndex) {
      pushPlainChars(markupText.slice(lastIndex, match.index));
    }

    if (match[1]) {
      const inner = match[1].slice(1, -1);
      const pipeIdx = inner.indexOf('|');
      const base = inner.slice(0, pipeIdx);
      const reading = inner.slice(pipeIdx + 1);
      atoms.push({
        raw: match[1],
        surface: base,
        reading,
        kind: 'ruby'
      });
    } else if (match[2]) {
      atoms.push({
        raw: match[2],
        surface: match[2],
        reading: match[2],
        kind: 'blank'
      });
    } else if (match[3]) {
      atoms.push({
        raw: match[3],
        surface: match[3],
        reading: match[3],
        kind: 'punct'
      });
    }

    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < markupText.length) {
    pushPlainChars(markupText.slice(lastIndex));
  }

  return atoms;
}

/**
 * 단독 등장 시 클릭 비활성화할 조사·어미·조동사 목록
 */
const NON_CLICKABLE_PARTICLES = new Set([
  'は', 'が', 'を', 'に', 'で', 'と', 'も', 'の', 'へ', 'や', 'か',
  'から', 'まで', 'より', 'よ', 'ね', 'な', 'なあ', 'よね', 'かな', 'かしら',
  'わ', 'ぞ', 'ぜ', 'さ', 'っけ', 'って', 'とか', 'など', 'だけ', 'しか',
  'さえ', 'こそ', 'ほど', 'くらい', 'ぐらい', 'ばかり', 'でも', 'には',
  'では', 'とは', 'にも', 'への', 'からの', 'までの', 'のに', 'ので',
  'ても', 'たら', 'なら', 'だ', 'です', 'でした', 'だった', 'じゃない',
  'ではない', 'ではありません', 'でございます'
]);

/**
 * 한자(`[漢字|かんじ]`) 바로 뒤에 이어질 수 있는 동사·형용사 활용 어미(오쿠리가나) 정규식
 * - 명사 뒤 조사(`は, が, を, に, で, と, も, の, へ` 등)나 단독 `だ/で/です`는 절대 결합하지 않도록 설계
 */
const OKURIGANA_SUFFIX_PATTERNS: string[] = [
  // い형용사 어미
  'しかった', 'しくなかった', 'しくない', 'しくて', 'しければ', 'しい', 'しく',
  'かった', 'くなかった', 'くない', 'くて', 'ければ',
  'かい', 'かく', 'かかった',
  // な형용사 어미 (예: [静|しず]か, [確|たし]か)
  'かだった', 'かで', 'かな', 'かに',
  // 5단·1단 동사 활용 어미 (과거/부정/정중/가능/수동/사역/진행/축약)
  'ませんでした', 'なかった', 'ました', 'ません', 'ます',
  'られない', 'られた', 'られて', 'られる',
  'れない', 'れた', 'れて', 'れる',
  'させない', 'させた', 'させて', 'させる',
  'ちゃった', 'ちゃう', 'じゃった', 'じゃう',
  'ている', 'ていた', 'ていく', 'てくる', 'ておく', 'てある',
  'ないで', 'なくて', 'なければ', 'なきゃ', 'なくちゃ', 'ずに',
  'んだ', 'んで', 'いだ', 'いで', 'った', 'って',
  'いた', 'いて', 'した', 'して', 'ちた', 'ちて', 'びた', 'びて', 'みた', 'みて', 'りた', 'りて',
  'えた', 'えて', 'けた', 'けて', 'げた', 'げて', 'せた', 'せて', 'てた', 'てて', 'ねた', 'ねて', 'べた', 'べて', 'めた', 'めて', 'れた', 'れて',
  'かない', 'がない', 'さない', 'たない', 'なない', 'ばない', 'まない', 'らない', 'わない',
  'きない', 'ぎない', 'しない', 'ちない', 'びない', 'みない', 'りない',
  'えない', 'けない', 'げない', 'せない', 'てない', 'ねない', 'べない', 'めない', 'れない',
  'きます', 'ぎます', 'します', 'ちます', 'びます', 'みます', 'ります', 'います',
  'えます', 'けます', 'げます', 'せます', 'てます', 'ねます', 'べます', 'めます', 'れます',
  'がる', 'がった', 'がって',
  'ない', 'たい', 'たくて', 'たかった',
  'えば', 'けば', 'げば', 'せば', 'てば', 'ねば', 'べば', 'めば', 'れば',
  'おう', 'こう', 'ごう', 'そう', 'とう', 'のう', 'ぼう', 'もう', 'ろう', 'よう',
  'た', 'て', 'い', 'く', 'ぐ', 'す', 'つ', 'ぬ', 'ぶ', 'む', 'る', '우'.replace('우', 'う')
];

// 긴 어미부터 매칭되도록 정렬
const SORTED_OKURIGANA_SUFFIXES = [...OKURIGANA_SUFFIX_PATTERNS].sort(
  (a, b) => b.length - a.length
);

function isKanjiOrRubyAtom(atom: SentenceAtom): boolean {
  return atom.kind === 'ruby' || KANJI_TEST_REGEX.test(atom.surface);
}

/**
 * 후리가나 마크업이 포함된 예문 문자열을 단어 클릭 사전 연동용 토큰 배열로 분리합니다.
 * - 모든 토큰의 `rawMarkup`을 이어 붙이면 원본 `markupText`와 100% 일치합니다.
 * - 조사, 문장부호, 빈칸(`___`)은 `isClickable: false`, 실질 어휘 및 한자어는 `isClickable: true`로 설정합니다.
 */
export function tokenizeInteractiveSentence(
  markupText: string,
  contextGrammar?: GrammarItem,
  exampleTranslation?: string
): InteractiveWordToken[] {
  if (!markupText) {
    return [];
  }

  const atoms = splitIntoAtoms(markupText);
  const tokens: InteractiveWordToken[] = [];
  const globalIdx = getGlobalVocabIndex();

  const contextVocabSurfaces = new Set<string>();
  for (const v of contextGrammar?.vocab ?? []) {
    if (v.surface) contextVocabSurfaces.add(v.surface.trim());
    if (v.baseForm) contextVocabSurfaces.add(v.baseForm.trim());
  }

  const makeClickableToken = (slice: SentenceAtom[]): InteractiveWordToken => {
    const rawMarkup = slice.map((a) => a.raw).join('');
    const surface = slice.map((a) => a.surface).join('');
    const readingHint = slice.map((a) => a.reading).join('');
    const details = lookupWordDetails(surface, readingHint, contextGrammar);

    return {
      rawMarkup,
      surface,
      isClickable: true,
      wordInfo: {
        ...details,
        exampleSentence: markupText,
        exampleTranslation,
        sourceGrammarId: details.sourceGrammarId ?? contextGrammar?.id
      }
    };
  };

  let i = 0;
  while (i < atoms.length) {
    const current = atoms[i];

    // 1. 빈칸(`___`) 및 문장부호·공백은 항상 클릭 불가 단독 토큰으로 유지
    if (current.kind === 'blank' || current.kind === 'punct') {
      tokens.push({
        rawMarkup: current.raw,
        surface: current.surface,
        isClickable: false
      });
      i += 1;
      continue;
    }

    // 현재 위치부터 다음 빈칸/문장부호 전까지의 최대 경계 탐색
    let maxEnd = i;
    while (maxEnd < atoms.length && atoms[maxEnd].kind !== 'blank' && atoms[maxEnd].kind !== 'punct') {
      maxEnd += 1;
    }

    // 2. contextGrammar.vocab에 등록된 surface/baseForm 최장 일치 우선 매칭
    let matchedEnd = -1;
    const maxLookahead = Math.min(maxEnd, i + 12);
    for (let end = maxLookahead; end > i; end--) {
      const candidateSurface = atoms
        .slice(i, end)
        .map((a) => a.surface)
        .join('');
      if (contextVocabSurfaces.has(candidateSurface)) {
        matchedEnd = end;
        break;
      }
    }

    if (matchedEnd > i) {
      tokens.push(makeClickableToken(atoms.slice(i, matchedEnd)));
      i = matchedEnd;
      continue;
    }

    // 3. 미화어/경어 접두사 `お`/`ご` + 한자어가 사전에 등록된 경우 결합 (예: お金, ご飯, お客様, お忙しい)
    if (
      (current.surface === 'お' || current.surface === 'ご') &&
      i + 1 < maxEnd &&
      isKanjiOrRubyAtom(atoms[i + 1])
    ) {
      for (let end = Math.min(maxEnd, i + 8); end > i + 1; end--) {
        const cand = atoms
          .slice(i, end)
          .map((a) => a.surface)
          .join('');
        if (globalIdx.bySurface.has(cand) || globalIdx.byBaseForm.has(cand)) {
          matchedEnd = end;
          break;
        }
      }
      if (matchedEnd > i) {
        tokens.push(makeClickableToken(atoms.slice(i, matchedEnd)));
        i = matchedEnd;
        continue;
      }
    }

    // 4. 루비(`[漢字|かんじ]`) 또는 한자로 시작하는 어절 처리
    if (isKanjiOrRubyAtom(current)) {
      let kanjiEnd = i + 1;
      // 연속된 한자/루비 결합 (예: [試|し][合|あい]), 단 각각이 독립 단어인지 확인하되 기본적으로 연속 한자는 한 단어로 묶음
      while (kanjiEnd < maxEnd && isKanjiOrRubyAtom(atoms[kanjiEnd])) {
        kanjiEnd += 1;
      }

      // 복합동사 중간 히라가나 결합 지원 (예: [思|おも]い[出|だ]す, [引|ひ]っ[越|こ]す, [間|ま]に[合|あ]う 제외 조사 분리)
      if (
        kanjiEnd + 1 < maxEnd &&
        atoms[kanjiEnd].kind === 'char' &&
        HIRAGANA_CHAR_REGEX.test(atoms[kanjiEnd].surface) &&
        !NON_CLICKABLE_PARTICLES.has(atoms[kanjiEnd].surface) &&
        isKanjiOrRubyAtom(atoms[kanjiEnd + 1])
      ) {
        kanjiEnd += 2;
        while (kanjiEnd < maxEnd && isKanjiOrRubyAtom(atoms[kanjiEnd])) {
          kanjiEnd += 1;
        }
      }

      // 한자 뒤에 이어지는 히라가나 문자열 추출하여 오쿠리가나/활용어미 결합 여부 판별
      let kanaTailEnd = kanjiEnd;
      while (
        kanaTailEnd < maxEnd &&
        atoms[kanaTailEnd].kind === 'char' &&
        HIRAGANA_CHAR_REGEX.test(atoms[kanaTailEnd].surface)
      ) {
        kanaTailEnd += 1;
      }

      const trailingKana = atoms
        .slice(kanjiEnd, kanaTailEnd)
        .map((a) => a.surface)
        .join('');

      let wordEnd = kanjiEnd;

      if (trailingKana.length > 0) {
        // 4-a) 사전에 정확히 일치하는 표면형/원형이 있으면 우선 채택
        for (let len = Math.min(trailingKana.length, 8); len >= 1; len--) {
          const fullCand =
            atoms
              .slice(i, kanjiEnd)
              .map((a) => a.surface)
              .join('') + trailingKana.slice(0, len);
          if (globalIdx.bySurface.has(fullCand) || globalIdx.byBaseForm.has(fullCand)) {
            wordEnd = kanjiEnd + len;
            break;
          }
        }

        // 4-b) 사전 어간(kanjiStem)과 일치하거나 단일 한자 용언인 경우 오쿠리가나 결합
        if (wordEnd === kanjiEnd) {
          const kanjiPart = atoms
            .slice(i, kanjiEnd)
            .map((a) => a.surface)
            .join('');
          const kanjiReading = atoms
            .slice(i, kanjiEnd)
            .map((a) => a.reading)
            .join('');

          const isKnownPureNoun =
            globalIdx.byBaseForm.get(kanjiPart)?.pos === '명사' &&
            !globalIdx.stemList.some(
              (s) => s.kanjiStem === kanjiPart && (!s.readingStem || kanjiReading.startsWith(s.readingStem))
            );

          // 뒤따르는 히라가나가 독립 부사/단어(예: たくさん, とても, すぐ 등, 3글자 이상)로 시작하면 분리
          let startsWithIndependentKanaWord = false;
          for (let kLen = Math.min(trailingKana.length, 6); kLen >= 3; kLen--) {
            const prefix = trailingKana.slice(0, kLen);
            if (CORE_KANA_VOCAB_MAP[prefix] && !['ない', 'なかった', 'なくて', 'なければ'].includes(prefix)) {
              startsWithIndependentKanaWord = true;
              break;
            }
          }

          if (!isKnownPureNoun && !startsWithIndependentKanaWord) {
            for (const suffix of SORTED_OKURIGANA_SUFFIXES) {
              if (trailingKana.startsWith(suffix)) {
                // `た/て` 단독은 명사 뒤에 오지 않지만, `か`(의문조사) 단독은 오매칭 방지를 위해 제외
                wordEnd = kanjiEnd + suffix.length;
                break;
              }
            }
          }
        }
      }

      tokens.push(makeClickableToken(atoms.slice(i, wordEnd)));
      i = wordEnd;
      continue;
    }

    // 5. 가타카나 연속 단어 (예: スマホ, アルバイト, テスト)
    if (/^[\u30a1-\u30fc]$/.test(current.surface)) {
      let kataEnd = i + 1;
      while (kataEnd < maxEnd && /^[\u30a1-\u30fc]$/.test(atoms[kataEnd].surface)) {
        kataEnd += 1;
      }
      tokens.push(makeClickableToken(atoms.slice(i, kataEnd)));
      i = kataEnd;
      continue;
    }

    // 6. 순수 히라가나 구간: CORE_KANA_VOCAB_MAP 또는 globalIdx 최장 일치 매칭
    let kanaMatchedEnd = -1;
    for (let end = Math.min(maxEnd, i + 8); end > i; end--) {
      // 중간에 루비/한자가 섞이면 중단 (다음 루프에서 한자 토큰으로 정확히 처리되도록)
      if (atoms.slice(i, end).some((a) => isKanjiOrRubyAtom(a))) {
        continue;
      }
      const cand = atoms
        .slice(i, end)
        .map((a) => a.surface)
        .join('');

      if (NON_CLICKABLE_PARTICLES.has(cand)) {
        continue;
      }

      if (CORE_KANA_VOCAB_MAP[cand] || globalIdx.bySurface.has(cand) || globalIdx.byBaseForm.has(cand)) {
        // 1글자 히라가나는 조사 오매칭 위험이 있으므로 클릭 대상에서 제외
        if (cand.length >= 2) {
          kanaMatchedEnd = end;
          break;
        }
      }
    }

    if (kanaMatchedEnd > i) {
      tokens.push(makeClickableToken(atoms.slice(i, kanaMatchedEnd)));
      i = kanaMatchedEnd;
      continue;
    }

    // 7. 조사·조동사·기타 비클릭 히라가나 처리 (인접 비클릭 일반 텍스트 병합)
    const prev = tokens[tokens.length - 1];
    if (prev && !prev.isClickable && prev.surface !== '___' && !/^_{2,}|＿{2,}$/.test(prev.surface)) {
      prev.rawMarkup += current.raw;
      prev.surface += current.surface;
    } else {
      tokens.push({
        rawMarkup: current.raw,
        surface: current.surface,
        isClickable: false
      });
    }
    i += 1;
  }

  return tokens;
}
