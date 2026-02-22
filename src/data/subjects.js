import subjects from './subjects.json';
import kanji from './kanji.json';
import englishWords from './english-350-550.json';

export const SUBJECTS = subjects;

export const MODE_MAP = {
  kanji: [
    { id: 'reading', name: '読みタイピング', description: '漢字を見て読みをひらがな入力' },
    { id: 'writing', name: '書き', description: '読みを見て漢字を手書き＋入力' },
    { id: 'compound', name: '熟語', description: '熟語の読み/書きをランダム出題' }
  ],
  english: [
    { id: 'vocab', name: '英単語 350-550', description: '英語→日本語のみ' },
    { id: 'past', name: '過去形', description: '準備中' },
    { id: 'textbook', name: '教科書単語', description: '後日追加' }
  ]
};

export const QUESTION_BANK = {
  kanji: {
    reading: kanji.map((k, index) => ({ id: `kr-${index}`, prompt: k.kanji, answers: [k.reading] })),
    writing: kanji.map((k, index) => ({ id: `kw-${index}`, prompt: k.reading, answers: [k.kanji] })),
    compoundBase: kanji.flatMap((k, index) =>
      k.compounds.map((word, cIndex) => ({ id: `kc-${index}-${cIndex}`, word, reading: k.reading }))
    )
  },
  english: {
    vocab: englishWords.map((word) => ({ id: `e-${word.id}`, prompt: word.english, answers: word.answers })),
    past: [],
    textbook: []
  }
};
