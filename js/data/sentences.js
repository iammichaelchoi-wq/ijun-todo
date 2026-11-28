// 문장 빈칸 채우기 기본 세트
// 형식: '문장(빈칸은 ___)|정답|보기1,보기2,보기3,보기4|뜻'

const RAW = `
She ___ to school every day.|goes|go,goes,going,gone|그녀는 매일 학교에 가요.
I ___ a cat.|have|have,has,having,is|나는 고양이가 있어요.
He ___ my best friend.|is|is,am,are,be|그는 나의 가장 친한 친구예요.
They ___ playing soccer.|are|is,am,are,be|그들은 축구를 하고 있어요.
I ___ apples.|like|like,likes,liking,liked|나는 사과를 좋아해요.
The dog ___ very fast.|runs|run,runs,running,runned|그 개는 아주 빨리 달려요.
Look ___ the sky!|at|at,on,in,to|하늘을 봐!
The book is ___ the table.|on|on,of,to,and|책이 탁자 위에 있어요.
The cat is ___ the box.|in|in,of,to,and|고양이가 상자 안에 있어요.
I ___ to the park yesterday.|went|go,went,goes,going|나는 어제 공원에 갔어요.
She ___ a red hat.|has|have,has,having,is|그녀는 빨간 모자가 있어요.
Can you ___ me?|help|help,helps,helping,helped|나를 도와줄 수 있어요?
It is very ___ today. I need my umbrella.|rainy|rainy,sunny,hot,dry|오늘은 비가 많이 와요. 우산이 필요해요.
I brush my ___ every morning.|teeth|teeth,hands,shoes,book|나는 매일 아침 이를 닦아요.
My mom ___ dinner every night.|cooks|cook,cooks,cooking,cooked|엄마는 매일 저녁을 요리해요.
Birds can ___.|fly|fly,swim,read,cook|새는 날 수 있어요.
Fish live in the ___.|water|water,tree,sky,house|물고기는 물속에 살아요.
___ is your name?|What|What,Who,Where,When|이름이 뭐예요?
___ are you? I'm fine.|How|How,What,Who,Where|어떻게 지내요? 잘 지내요.
___ is my bag? It's under the chair.|Where|Where,What,Who,How|내 가방 어디 있어요? 의자 밑에 있어요.
There ___ two cats in the garden.|are|is,are,am,be|정원에 고양이가 두 마리 있어요.
This is ___ apple.|an|a,an,two,many|이것은 사과예요.
I see ___ elephant.|an|a,an,two,many|코끼리가 보여요.
He is taller ___ me.|than|than,then,that,and|그는 나보다 키가 커요.
I eat breakfast ___ the morning.|in|in,on,at,to|나는 아침에 아침밥을 먹어요.
She is ___ a book.|reading|read,reads,reading,readed|그녀는 책을 읽고 있어요.
Yesterday, I ___ a big fish.|saw|see,saw,seeing,sees|어제 나는 큰 물고기를 봤어요.
Please ___ the door.|open|open,opens,opening,opened|문을 열어 주세요.
Ice is very ___.|cold|cold,hot,sweet,loud|얼음은 아주 차가워요.
An elephant is very ___.|big|big,small,tiny,short|코끼리는 아주 커요.
I wash my hands with ___ and water.|soap|soap,milk,juice,sand|나는 비누와 물로 손을 씻어요.
Do you ___ a pencil?|have|have,has,having,is|연필 있어요?
He doesn't ___ milk.|like|like,likes,liking,liked|그는 우유를 좋아하지 않아요.
My sister and I ___ twins.|are|is,am,are,be|언니(누나)와 나는 쌍둥이예요.
Where ___ you live?|do|do,does,is,are|어디에 살아요?
What ___ she doing?|is|is,are,do,does|그녀는 뭘 하고 있어요?
The baby is sleeping, so please be ___.|quiet|quiet,loud,noisy,fast|아기가 자고 있으니 조용히 해 주세요.
We use our ___ to hear.|ears|ears,eyes,nose,hands|우리는 귀로 들어요.
We use our eyes to ___.|see|see,eat,hear,smell|우리는 눈으로 봐요.
A week has seven ___.|days|days,months,years,hours|일주일은 7일이에요.
Thank you! You're ___.|welcome|welcome,well,wet,window|고마워요! 천만에요.
The cat ___ on the sofa now.|is sleeping|is sleeping,sleep,are sleeping,sleeping|고양이가 지금 소파에서 자고 있어요.
Tom ___ his homework every day.|does|do,does,doing,done|톰은 매일 숙제를 해요.
I ___ my grandma last weekend.|visited|visit,visited,visits,visiting|나는 지난 주말에 할머니 댁에 갔어요.
Let's ___ a song together.|sing|sing,sings,singing,sang|같이 노래 부르자.
She ___ her teeth before bed.|brushes|brush,brushes,brushing,brushed|그녀는 자기 전에 이를 닦아요.
How ___ apples do you have?|many|many,much,old,big|사과가 몇 개 있어요?
The sun ___ in the east.|rises|rise,rises,rising,rose|해는 동쪽에서 떠요.
I am hungry. I want to ___ something.|eat|eat,sleep,run,read|배고파요. 뭔가 먹고 싶어요.
It's dark. Please turn ___ the light.|on|on,in,at,up|어두워요. 불을 켜 주세요.
`;

export const SENTENCES = RAW.trim()
  .split('\n')
  .map((line) => {
    const [text, answer, opts, ko = ''] = line.split('|');
    return { text: text.trim(), answer: answer.trim(), options: opts.split(',').map((s) => s.trim()), ko: ko.trim() };
  });

/** 빈칸을 채운 완성 문장 */
export function fullSentence(s) {
  return s.text.replace('___', s.answer);
}
