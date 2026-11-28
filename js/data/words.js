// 기본 영어 단어 (동화책을 읽는 1~2학년 수준)
// 형식: '영어|뜻|이모지'  — 이모지가 있는 단어는 "그림 보고 고르기"에도 나온다.
// 엄마가 추가하는 "이번 주 단어"는 설정 화면에서 넣고, 기기 안에 저장된다.

const RAW = `
cat|고양이|🐱
dog|개|🐶
rabbit|토끼|🐰
mouse|쥐|🐭
bear|곰|🐻
tiger|호랑이|🐯
lion|사자|🦁
monkey|원숭이|🐵
elephant|코끼리|🐘
giraffe|기린|🦒
zebra|얼룩말|🦓
horse|말|🐴
cow|소|🐮
pig|돼지|🐷
sheep|양|🐑
chicken|닭|🐔
duck|오리|🦆
frog|개구리|🐸
fish|물고기|🐟
whale|고래|🐳
dolphin|돌고래|🐬
shark|상어|🦈
octopus|문어|🐙
turtle|거북|🐢
snake|뱀|🐍
bird|새|🐦
owl|부엉이|🦉
penguin|펭귄|🐧
bee|벌|🐝
butterfly|나비|🦋
ant|개미|🐜
spider|거미|🕷️
snail|달팽이|🐌
fox|여우|🦊
wolf|늑대|🐺
panda|판다|🐼
koala|코알라|🐨
crocodile|악어|🐊
dinosaur|공룡|🦕
dragon|용|🐉
apple|사과|🍎
banana|바나나|🍌
grapes|포도|🍇
orange|오렌지|🍊
strawberry|딸기|🍓
watermelon|수박|🍉
peach|복숭아|🍑
cherry|체리|🍒
lemon|레몬|🍋
pear|배|🍐
carrot|당근|🥕
corn|옥수수|🌽
potato|감자|🥔
tomato|토마토|🍅
bread|빵|🍞
cheese|치즈|🧀
egg|달걀|🥚
milk|우유|🥛
rice|밥|🍚
cake|케이크|🍰
cookie|쿠키|🍪
candy|사탕|🍬
pizza|피자|🍕
ice cream|아이스크림|🍦
juice|주스|🧃
water|물|💧
soup|수프|🍲
noodles|국수|🍜
sandwich|샌드위치|🥪
honey|꿀|🍯
sun|해|☀️
moon|달|🌙
star|별|⭐
cloud|구름|☁️
rain|비|🌧️
snow|눈|❄️
rainbow|무지개|🌈
tree|나무|🌳
flower|꽃|🌸
leaf|잎|🍃
mountain|산|⛰️
sea|바다|🌊
fire|불|🔥
wind|바람|🌬️
house|집|🏠
school|학교|🏫
door|문|🚪
window|창문|🪟
bed|침대|🛏️
chair|의자|🪑
book|책|📖
pencil|연필|✏️
bag|가방|🎒
clock|시계|⏰
key|열쇠|🔑
phone|전화기|📱
cup|컵|🥤
spoon|숟가락|🥄
ball|공|⚽
kite|연|🪁
balloon|풍선|🎈
gift|선물|🎁
crown|왕관|👑
umbrella|우산|☂️
car|자동차|🚗
bus|버스|🚌
train|기차|🚆
airplane|비행기|✈️
boat|배(탈것)|⛵
bike|자전거|🚲
rocket|로켓|🚀
truck|트럭|🚚
hat|모자|🎩
shoes|신발|👟
shirt|셔츠|👕
dress|원피스|👗
socks|양말|🧦
glasses|안경|👓
eye|눈(몸)|👁️
ear|귀|👂
nose|코|👃
mouth|입|👄
hand|손|✋
foot|발|🦶
tooth|이(치아)|🦷
heart|하트|❤️
baby|아기|👶
king|왕|🤴
queen|여왕|👸
doctor|의사|🧑‍⚕️
teacher|선생님|🧑‍🏫
family|가족|👨‍👩‍👦
happy|행복한|😊
sad|슬픈|😢
angry|화난|😠
sleepy|졸린|😴
scared|무서운|😱
hot|뜨거운|🥵
cold|추운|🥶
big|큰|
small|작은|
fast|빠른|
slow|느린|
tall|키가 큰|
short|짧은, 키가 작은|
new|새로운|
old|오래된, 나이 든|
run|달리다|🏃
swim|수영하다|🏊
jump|뛰어오르다|
sing|노래하다|🎤
dance|춤추다|💃
read|읽다|📚
write|쓰다|📝
draw|그리다|🎨
sleep|자다|🛌
eat|먹다|🍽️
drink|마시다|
cook|요리하다|🍳
play|놀다|
walk|걷다|🚶
climb|오르다|🧗
fly|날다|
listen|듣다|🎧
think|생각하다|🤔
laugh|웃다|😂
cry|울다|😭
brush|솔질하다, 닦다|🪥
wash|씻다|🧼
open|열다|
close|닫다|
help|돕다|
friend|친구|
morning|아침|🌅
night|밤|🌃
today|오늘|
tomorrow|내일|
red|빨간색|🔴
blue|파란색|🔵
yellow|노란색|🟡
green|초록색|🟢
purple|보라색|🟣
black|검은색|⚫
white|흰색|⚪
brown|갈색|🟤
`;

export const WORDS = RAW.trim()
  .split('\n')
  .map((line) => {
    const [en, ko, emoji = ''] = line.split('|');
    return { en: en.trim(), ko: ko.trim(), emoji: emoji.trim() };
  });

// 따라 말하기용 짧은 표현
export const PHRASES = [
  ['Good morning!', '좋은 아침이에요!'],
  ['Good night!', '잘 자요!'],
  ['Thank you very much.', '정말 고마워요.'],
  ['How are you?', '잘 지내요?'],
  ["I'm fine, thank you.", '잘 지내요, 고마워요.'],
  ['Nice to meet you.', '만나서 반가워요.'],
  ['I love you, Mom.', '엄마 사랑해요.'],
  ['I love you, Dad.', '아빠 사랑해요.'],
  ['My name is Ijun.', '내 이름은 이준이에요.'],
  ['I am eight years old.', '나는 여덟 살이에요.'],
  ['Can I have some water?', '물 좀 마셔도 돼요?'],
  ["Let's play together!", '같이 놀자!'],
  ['I like reading books.', '나는 책 읽는 걸 좋아해요.'],
  ['What is your name?', '이름이 뭐예요?'],
  ['See you tomorrow!', '내일 봐요!'],
  ['Excuse me.', '실례합니다.'],
  ["I'm sorry.", '미안해요.'],
  ['That is so cool!', '정말 멋지다!'],
  ['I can do it!', '나는 할 수 있어!'],
  ['It is a sunny day.', '맑은 날이에요.'],
  ['The cat is sleeping.', '고양이가 자고 있어요.'],
  ['I have a red ball.', '나는 빨간 공이 있어요.'],
];
