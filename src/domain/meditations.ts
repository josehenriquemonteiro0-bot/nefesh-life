/**
 * Biblioteca de meditação NEFESH (sem dependências: usada pela app e pelo assistente no servidor).
 *
 * Cada sessão é uma sequência de passos: uma frase dita pela voz e uma pausa (segundos) para
 * praticar. Hoje a voz é a do telemóvel; quando houver gravações reais (ex.: de um psicólogo
 * parceiro), basta pôr o endereço em `audio` e o leitor passa a tocar a gravação.
 * Textos de bem-estar, sem promessas clínicas (a rever por um psicólogo antes do lançamento).
 */

export type Collection = 'manha' | 'acalmar' | 'foco' | 'dormir' | 'bemestar';
export const COLLECTIONS: [Collection, string, string][] = [
  ['manha', 'Manhã', '🌅'],
  ['acalmar', 'Acalmar', '😮‍💨'],
  ['foco', 'Foco', '🎯'],
  ['dormir', 'Dormir', '🌙'],
  ['bemestar', 'Bem-estar', '💚'],
];

export type Ambient = 'chuva' | 'mar' | 'tom' | 'nenhum';

export interface Meditation {
  id: string;
  title: string;
  collection: Collection;
  /** duração anunciada (minutos) */
  minutes: number;
  desc: string;
  /** grátis no plano gratuito (as outras são Premium; tudo aberto na fase de teste) */
  free?: boolean;
  /** som de fundo sugerido */
  ambient: Ambient;
  /** frase e pausa (s) depois dela */
  steps: [string, number][];
  /** gravação real (quando existir): o leitor toca-a em vez da voz do telemóvel */
  audio?: string;
}

export const MEDITATIONS: Meditation[] = [
  {
    id: 'intencao',
    title: 'Intenção para o dia',
    collection: 'manha',
    minutes: 5,
    desc: 'Comece o dia com calma e escolha uma intenção simples.',
    ambient: 'tom',
    steps: [
      ['Bom dia. Sente-se de forma confortável, com as costas direitas e os ombros soltos.', 6],
      ['Feche os olhos, ou baixe o olhar para o chão à sua frente.', 5],
      ['Inspire fundo pelo nariz… e solte o ar devagar pela boca.', 8],
      ['Mais uma vez. Inspire… e expire, deixando sair o que ainda resta do sono.', 10],
      ['Agora deixe a respiração seguir o seu ritmo natural. Não precisa de a controlar.', 20],
      ['Repare no corpo neste momento: os pés no chão, as mãos pousadas, o peso do corpo na cadeira.', 25],
      ['Pense no dia que começa. Sem pressa e sem listas. Apenas repare no que o espera.', 25],
      ['Agora pergunte a si mesmo: como quero estar hoje? Calmo? Presente? Paciente? Com energia?', 20],
      ['Escolha uma só palavra para a sua intenção de hoje. Diga-a em silêncio, para si.', 25],
      ['Inspire, e imagine essa palavra a encher o seu peito. Expire, e deixe-a espalhar-se pelo corpo.', 30],
      ['Sempre que o dia acelerar, pode voltar a esta palavra com uma única respiração.', 15],
      ['Agradeça a si mesmo por este momento. Mexa devagar os dedos das mãos e dos pés.', 8],
      ['Quando estiver pronto, abra os olhos. Bom dia, e boa intenção.', 3],
    ],
  },
  {
    id: 'ritual',
    title: 'O ritual consciente',
    collection: 'manha',
    minutes: 3,
    desc: 'Tome a sua Spirulina com atenção plena: um momento só seu.',
    free: true,
    ambient: 'tom',
    steps: [
      ['Este é o seu ritual. Tenha a sua Spirulina e um copo de água à sua frente.', 5],
      ['Antes de tomar, faça uma pausa. Inspire fundo… e expire devagar.', 8],
      ['Olhe para o copo de água. Repare na luz, na transparência, na frescura.', 12],
      ['Este gesto pequeno, repetido todos os dias, é uma forma de cuidar de si.', 8],
      ['Tome agora a sua Spirulina, sem pressa. Beba a água devagar, gole a gole.', 25],
      ['Sinta a água a descer, fresca. Repare no corpo a receber o que lhe dá.', 20],
      ['Inspire, e pense numa coisa boa que quer para o seu corpo hoje.', 15],
      ['Expire, e deixe esse desejo ficar consigo durante o dia.', 12],
      ['O seu ritual está feito. Pode marcar a toma na app, e seguir o seu dia com calma.', 3],
    ],
  },
  {
    id: 'ansiedade',
    title: 'Acalmar a ansiedade',
    collection: 'acalmar',
    minutes: 5,
    desc: 'Quando o coração acelera e a cabeça não para: cinco minutos para voltar ao chão.',
    free: true,
    ambient: 'chuva',
    steps: [
      ['Está tudo bem. Vamos fazer isto juntos, devagar.', 4],
      ['Pouse os pés bem assentes no chão. Sinta o chão por baixo de si, firme.', 8],
      ['Ponha uma mão no peito e a outra na barriga.', 5],
      ['Inspire pelo nariz, contando até quatro, e sinta a barriga a subir.', 6],
      ['Expire pela boca, devagar, contando até seis. A expiração mais longa acalma o corpo.', 8],
      ['Continue assim: inspire em quatro… expire em seis. Ao seu ritmo.', 40],
      ['Se vierem pensamentos, não os afaste. Repare neles como nuvens a passar, e volte à respiração.', 30],
      ['Agora olhe à sua volta, ou imagine o espaço onde está. Repare em três coisas que consegue ver.', 20],
      ['Repare em dois sons à sua volta, perto ou longe.', 15],
      ['E numa coisa que consegue sentir com as mãos: a roupa, a mesa, a pele.', 15],
      ['Volte a respirar: inspire em quatro… expire em seis.', 30],
      ['A ansiedade é como uma onda: sobe, e depois desce. Você está aqui, e está seguro.', 15],
      ['Quando estiver pronto, faça uma última respiração funda, e continue o seu dia com mais calma.', 3],
    ],
  },
  {
    id: 'antes',
    title: 'Antes de um momento importante',
    collection: 'acalmar',
    minutes: 3,
    desc: 'Uma reunião, um exame, uma conversa difícil: chegue centrado.',
    ambient: 'tom',
    steps: [
      ['Faltam poucos minutos. Vamos usá-los para chegar centrado.', 4],
      ['Sente-se direito, como alguém confiante. Os ombros para trás e para baixo.', 6],
      ['Faça a respiração quadrada: inspire em quatro, segure em quatro, expire em quatro, segure em quatro.', 5],
      ['Inspire… dois, três, quatro. Segure… dois, três, quatro. Expire… dois, três, quatro. Segure… dois, três, quatro.', 20],
      ['Continue sozinho, mais três vezes, ao seu ritmo.', 45],
      ['Lembre-se de uma vez em que correu bem. Veja essa imagem por um momento.', 20],
      ['Você está preparado. Não precisa de ser perfeito: precisa de estar presente.', 10],
      ['Uma última respiração funda. E vá. Boa sorte.', 2],
    ],
  },
  {
    id: 'pausa',
    title: 'Pausa no trabalho',
    collection: 'foco',
    minutes: 3,
    desc: 'Três minutos para desligar o piloto automático e voltar com a cabeça fresca.',
    free: true,
    ambient: 'chuva',
    steps: [
      ['Afaste os olhos do ecrã. Este momento é seu.', 4],
      ['Solte o maxilar, desça os ombros, e deixe as mãos pousadas.', 8],
      ['Inspire fundo… e expire como um suspiro, deixando sair a tensão.', 10],
      ['Rode devagar a cabeça para um lado… e para o outro. Sem forçar.', 15],
      ['Agora fique só com a respiração. Repare no ar a entrar fresco e a sair morno.', 30],
      ['Se a cabeça for para as tarefas, tudo bem. Volte com gentileza à respiração.', 30],
      ['Beba um copo de água, se tiver um por perto.', 15],
      ['Escolha a próxima coisa a fazer, só uma. E volte a ela com calma e atenção.', 6],
    ],
  },
  {
    id: 'presente',
    title: 'Voltar ao presente',
    collection: 'foco',
    minutes: 5,
    desc: 'Quando a cabeça está em mil sítios: os cinco sentidos trazem-no de volta.',
    ambient: 'tom',
    steps: [
      ['Vamos voltar ao aqui e agora, usando os sentidos.', 4],
      ['Inspire fundo… e expire devagar. Mais uma vez.', 12],
      ['Abra bem os olhos e repare em cinco coisas que consegue ver. Uma de cada vez, sem pressa.', 35],
      ['Agora, quatro coisas que consegue sentir: os pés nos sapatos, as costas na cadeira, a temperatura do ar, as mãos.', 35],
      ['Três sons que consegue ouvir, perto ou longe.', 30],
      ['Dois cheiros, ou dois cheiros de que gosta, se o ar não tiver nenhum.', 25],
      ['E um sabor: o que sente na boca neste momento.', 20],
      ['Repare como está agora, comparado com o início. Mais presente, mais aqui.', 15],
      ['Leve esta atenção para o que vai fazer a seguir.', 3],
    ],
  },
  {
    id: 'desligar',
    title: 'Desligar o dia',
    collection: 'dormir',
    minutes: 10,
    desc: 'Para deitar a cabeça na almofada e deixar o dia ficar para trás.',
    free: true,
    ambient: 'mar',
    steps: [
      ['Deite-se de forma confortável, de costas ou de lado. Esta é a última coisa que faz hoje.', 8],
      ['Feche os olhos. Faça uma respiração funda… e solte o ar devagar.', 10],
      ['Deixe o corpo pesar sobre o colchão. Não precisa de o segurar.', 15],
      ['Pense no dia que passou, como quem vê um filme ao longe. Sem julgar. Só veja.', 40],
      ['Houve coisas que correram bem. Escolha uma e fique com ela um momento.', 30],
      ['Houve coisas que ficaram por fazer. Diga-lhes em silêncio: amanhã trato de vocês.', 25],
      ['Agora imagine que cada expiração leva um pouco do dia embora, como uma onda que recua.', 40],
      ['Inspire… e expire, deixando ir. Inspire… e expire, mais leve.', 40],
      ['Relaxe a testa, os olhos, o maxilar. Deixe a língua solta.', 25],
      ['Relaxe o pescoço e os ombros. Os braços pesados. As mãos abertas.', 25],
      ['O peito sobe e desce sozinho. A barriga mole.', 25],
      ['As pernas pesadas, os pés soltos.', 25],
      ['Não há mais nada a fazer hoje. Só descansar.', 60],
      ['Pode ficar aqui, a respirar, e deixar o sono chegar quando quiser.', 60],
      ['Boa noite.', 10],
    ],
  },
  {
    id: 'bodyscan',
    title: 'Relaxamento do corpo',
    collection: 'dormir',
    minutes: 12,
    desc: 'Percorra o corpo dos pés à cabeça e solte a tensão de cada parte.',
    ambient: 'mar',
    steps: [
      ['Deite-se de costas, com os braços ao lado do corpo e as palmas viradas para cima, se for confortável.', 8],
      ['Feche os olhos e faça três respirações fundas, ao seu ritmo.', 25],
      ['Leve a atenção aos pés. Repare no que sente: calor, frio, formigueiro, ou nada. Tudo está certo.', 35],
      ['Imagine que a respiração chega até aos pés e, ao expirar, eles amolecem.', 30],
      ['Suba para as pernas: os tornozelos, as canelas, os joelhos. Deixe-as pesar.', 40],
      ['As coxas, a anca. Solte qualquer aperto que encontre.', 40],
      ['A barriga. Deixe-a subir e descer sozinha, sem a segurar.', 40],
      ['O peito e as costas. Repare no apoio do colchão por baixo de si.', 40],
      ['As mãos, os braços, os ombros. Os ombros descem, longe das orelhas.', 45],
      ['O pescoço, a nuca. A cabeça pesada na almofada.', 35],
      ['O rosto: a testa lisa, os olhos fundos, as bochechas soltas, o maxilar aberto.', 40],
      ['Agora sinta o corpo inteiro de uma vez, pesado e quente, a respirar.', 60],
      ['Se quiser dormir, deixe-se ir. Se quiser continuar o dia, mexa devagar os dedos.', 60],
      ['Obrigado por cuidar de si.', 10],
    ],
  },
  {
    id: '478',
    title: '4-7-8 para adormecer',
    collection: 'dormir',
    minutes: 5,
    desc: 'A respiração 4-7-8, guiada, para desacelerar à noite.',
    ambient: 'mar',
    steps: [
      ['Deite-se confortável. Vamos fazer a respiração quatro, sete, oito.', 5],
      ['Ponha a ponta da língua atrás dos dentes de cima. Expire todo o ar pela boca.', 6],
      ['Inspire pelo nariz… dois, três, quatro.', 1],
      ['Segure… dois, três, quatro, cinco, seis, sete.', 1],
      ['Expire pela boca, devagar… dois, três, quatro, cinco, seis, sete, oito.', 4],
      ['Mais uma. Inspire… dois, três, quatro. Segure… até sete. Expire… até oito.', 22],
      ['Continue sozinho, mais três vezes. Se sentir tonturas, volte à respiração normal.', 70],
      ['Agora respire normalmente. Sinta o corpo mais pesado e mais calmo.', 40],
      ['Deixe os pensamentos passarem como carros ao longe, sem ir atrás deles.', 60],
      ['Boa noite. Durma bem.', 10],
    ],
  },
  {
    id: 'pmr',
    title: 'Relaxamento muscular progressivo',
    collection: 'dormir',
    minutes: 8,
    desc: 'Contrair e soltar o corpo, grupo a grupo: das técnicas mais estudadas para dormir melhor.',
    free: true,
    ambient: 'mar',
    steps: [
      ['Deite-se de costas, confortável. Vamos contrair e soltar os músculos, uma parte do corpo de cada vez.', 6],
      ['Contraia com força moderada, sem dor. Se alguma parte do corpo estiver lesionada ou com cãibras, deixe-a de fora e fique só a respirar.', 5],
      ['Faça duas respirações calmas, a soltar bem o ar.', 12],
      ['Comece pelas mãos. Feche-as com força, como se apertasse uma bola… segure… cinco, quatro, três, dois, um.', 2],
      ['E solte. Abra as mãos e repare na diferença: o calor, o peso, o formigueiro.', 18],
      ['Agora os braços. Dobre os cotovelos e contraia os bíceps… segure… três, dois, um.', 2],
      ['Solte. Deixe os braços cair, pesados, ao lado do corpo.', 18],
      ['Os ombros. Suba-os em direção às orelhas, bem alto… segure… três, dois, um.', 2],
      ['E deixe-os cair. Sinta os ombros a descer, longe das orelhas.', 18],
      ['O rosto. Franza a testa, feche os olhos com força e aperte os dentes… segure… três, dois, um.', 2],
      ['Solte tudo. A testa lisa, os olhos pesados, o maxilar aberto e a língua solta.', 20],
      ['O pescoço. Encoste devagar a cabeça para trás, contra a almofada… segure… três, dois, um.', 2],
      ['Solte. A cabeça pesada, o pescoço mole.', 15],
      ['O peito e as costas. Inspire fundo, encha o peito e junte as omoplatas… segure… três, dois, um.', 2],
      ['Expire e solte. Sinta as costas a espalharem-se no colchão.', 18],
      ['A barriga. Contraia os abdominais, como se se preparasse para um toque… segure… três, dois, um.', 2],
      ['Solte. Deixe a barriga subir e descer, mole, com a respiração.', 18],
      ['As nádegas e as coxas. Aperte-as com força… segure… três, dois, um.', 2],
      ['Solte. As pernas pesadas, apoiadas.', 18],
      ['As pernas e os pés. Puxe as pontas dos pés na sua direção, com as pernas esticadas… segure… três, dois, um.', 2],
      ['Solte. E agora estique as pontas dos pés para a frente, suavemente… segure… três, dois, um.', 2],
      ['Solte. Os pés soltos, quentes, pesados.', 20],
      ['Agora percorra o corpo com a atenção, dos pés à cabeça. Se encontrar alguma tensão, solte-a ao expirar.', 40],
      ['O corpo inteiro está pesado e quente. Não há nada para fazer.', 45],
      ['Fique assim, a respirar devagar, e deixe o sono chegar quando quiser. Boa noite.', 30],
    ],
  },
  {
    id: 'baralhar',
    title: 'Baralhar a mente',
    collection: 'dormir',
    minutes: 8,
    desc: 'Para os pensamentos às voltas: imaginar coisas soltas, sem ligação, até o sono chegar.',
    ambient: 'chuva',
    steps: [
      ['Esta técnica ajuda quando a cabeça não para. Deite-se na posição em que costuma dormir e feche os olhos.', 6],
      ['A ideia é simples: dar à mente imagens soltas, sem história e sem importância. É o que ela faz sozinha quando está a adormecer.', 6],
      ['Escolha uma palavra simples, por exemplo: PRAIA. Comece pela primeira letra, o P.', 5],
      ['Pense numa palavra que comece por P, qualquer uma. Por exemplo, pão. Imagine um pão durante uns segundos: a cor, a forma, o cheiro.', 15],
      ['Agora outra palavra com P. Pato. Imagine o pato. Sem pressa.', 15],
      ['Mais uma com P. Pente, ponte, pera… a que vier. Imagine-a e deixe-a ir.', 20],
      ['Quando se cansar do P, passe para a letra seguinte, o R. Rio. Rosa. Relógio. Imagine cada uma.', 30],
      ['Se a cabeça voltar às preocupações, não faz mal. Volte, com calma, à letra onde estava.', 20],
      ['Continue sozinho, letra a letra, palavra a palavra. Imagens soltas, uma de cada vez.', 90],
      ['Não precisa de acabar a palavra PRAIA. Se o sono chegar a meio, ótimo.', 90],
      ['Continue a baralhar, devagar, até adormecer. Boa noite.', 60],
    ],
  },
  {
    id: 'nidra',
    title: 'Yoga Nidra',
    collection: 'dormir',
    minutes: 18,
    desc: 'O "sono consciente" do yoga: um descanso profundo, deitado, guiado do princípio ao fim.',
    ambient: 'mar',
    steps: [
      ['Bem-vindo ao Yoga Nidra. Deite-se de costas, com uma almofada debaixo dos joelhos se for mais confortável. Cubra-se, para não ter frio.', 8],
      ['Os braços afastados do corpo, as palmas para cima. Os pés caem soltos para os lados. Feche os olhos.', 8],
      ['Durante a prática, a única coisa a fazer é ouvir a minha voz. Se adormecer, está tudo bem.', 6],
      ['Ouça os sons mais distantes… depois os sons mais próximos… e o som da sua própria respiração.', 25],
      ['Agora escolha uma intenção curta, uma frase no presente, por exemplo: eu descanso com facilidade. Diga-a três vezes, em silêncio.', 25],
      ['Vamos percorrer o corpo. Leve a atenção a cada parte que eu disser, sem a mexer.', 4],
      ['O polegar da mão direita… o indicador… o dedo médio… o anelar… o mindinho… a palma da mão… as costas da mão… o pulso.', 8],
      ['O antebraço direito… o cotovelo… o braço… o ombro direito… a axila… o lado direito do corpo… a anca… a coxa… o joelho… a perna… o tornozelo… o calcanhar… a planta do pé… os dedos do pé direito.', 12],
      ['O polegar da mão esquerda… o indicador… o dedo médio… o anelar… o mindinho… a palma da mão… as costas da mão… o pulso.', 8],
      ['O antebraço esquerdo… o cotovelo… o braço… o ombro esquerdo… a axila… o lado esquerdo do corpo… a anca… a coxa… o joelho… a perna… o tornozelo… o calcanhar… a planta do pé… os dedos do pé esquerdo.', 12],
      ['As costas inteiras, apoiadas no chão… a nuca… o topo da cabeça… a testa… as sobrancelhas… os olhos… o nariz… as bochechas… os lábios… o queixo.', 12],
      ['O pescoço… o peito… a barriga… o corpo inteiro. O corpo inteiro, ao mesmo tempo.', 25],
      ['Agora a respiração. Sinta o ar a entrar e a sair pelas narinas, sem o mudar.', 20],
      ['Vamos contar as respirações para trás, de vinte e sete até um. Inspire, expire, vinte e sete. Inspire, expire, vinte e seis. Continue sozinho. Se se perder, recomece do vinte e sete.', 180],
      ['Deixe a contagem. Agora sinta o corpo muito pesado, como se fosse de pedra, a afundar no colchão.', 30],
      ['E agora o contrário: o corpo muito leve, como uma pena, quase a flutuar.', 30],
      ['Sinta calor, como se estivesse ao sol numa tarde de verão.', 25],
      ['E agora uma frescura suave, como uma brisa numa noite de verão.', 25],
      ['Imagine um lugar onde se sinta em paz: uma praia ao fim do dia, um jardim, uma casa de que gosta. Repare nas cores, nos sons, no cheiro.', 90],
      ['Fique nesse lugar, sem fazer nada. Só a descansar.', 180],
      ['Volte à sua intenção do início. Diga-a outra vez, três vezes, em silêncio.', 25],
      ['Se é hora de dormir, deixe-se ir, aqui mesmo. Se quer continuar o dia, mexa devagar os dedos, espreguice-se e abra os olhos quando estiver pronto.', 40],
      ['A prática de Yoga Nidra terminou. Boa noite, ou bom descanso.', 15],
    ],
  },
  {
    id: 'acordado',
    title: 'Acordado a meio da noite',
    collection: 'dormir',
    minutes: 6,
    desc: 'Para quando acorda e não volta a adormecer: o que fazer, sem ansiedade.',
    free: true,
    ambient: 'chuva',
    steps: [
      ['Acordou e o sono não volta. Acontece a toda a gente. Antes de mais nada: não olhe para as horas.', 6],
      ['Ficar deitado e quieto, mesmo acordado, já é descanso para o corpo. Não precisa de lutar contra isto.', 8],
      ['Vamos respirar devagar. Inspire pelo nariz em quatro tempos… e solte o ar devagar, em oito.', 12],
      ['Mais uma vez. Inspire… e uma expiração longa, como se embaciasse um espelho.', 12],
      ['Continue assim, ao seu ritmo. Cada expiração um pouco mais longa do que a inspiração.', 45],
      ['Se vierem pensamentos sobre amanhã, diga-lhes em silêncio: agora não, amanhã trato de vocês.', 25],
      ['Relaxe a testa, os olhos, o maxilar e os ombros.', 25],
      ['Se sentir que já passou bastante tempo, cerca de vinte minutos, e o sono não vem, levante-se.', 6],
      ['Vá para outra divisão, com pouca luz. Leia algo em papel, ou fique sentado a respirar. Sem ecrãs, se conseguir.', 6],
      ['Volte para a cama só quando sentir sono outra vez: os olhos pesados, os bocejos.', 6],
      ['Isto ensina o corpo a ligar a cama ao sono, e não à luta para dormir.', 6],
      ['Por agora, continue a respirar devagar. Inspire… e expire, longo.', 60],
      ['Descanse. O sono chega quando parar de o procurar.', 20],
    ],
  },
  {
    id: 'gratidao',
    title: 'Gratidão',
    collection: 'bemestar',
    minutes: 5,
    desc: 'Treine o olhar para o que corre bem: pessoas, momentos, o próprio corpo.',
    ambient: 'tom',
    steps: [
      ['Sente-se ou deite-se, como preferir. Feche os olhos.', 5],
      ['Inspire fundo… e expire devagar. Deixe o corpo assentar.', 15],
      ['Pense numa pessoa por quem sente gratidão. Veja o rosto dela.', 30],
      ['Lembre-se de um momento concreto com essa pessoa. Onde estavam? O que sentiu?', 35],
      ['Agora pense numa coisa simples de hoje que correu bem. Por mais pequena que seja.', 30],
      ['E agradeça ao seu corpo: pelas pernas que o levam, pelas mãos, pela respiração que não para.', 35],
      ['Repare no que sente no peito quando pensa nisto tudo.', 30],
      ['Se quiser, guarde estas três coisas no seu diário de gratidão, aqui na app.', 8],
      ['Abra os olhos devagar, quando estiver pronto.', 3],
    ],
  },
  {
    id: 'autocompaixao',
    title: 'Autocompaixão',
    collection: 'bemestar',
    minutes: 7,
    desc: 'Para os dias difíceis: falar consigo como falaria com um bom amigo.',
    ambient: 'chuva',
    steps: [
      ['Este é um momento para ser gentil consigo. Sente-se confortável e feche os olhos.', 6],
      ['Ponha uma mão sobre o coração. Sinta o calor da mão.', 10],
      ['Respire devagar e repare em como está hoje, sem tentar mudar nada.', 30],
      ['Se houver algo difícil, dê-lhe um nome em silêncio: cansaço, preocupação, tristeza.', 30],
      ['Lembre-se: toda a gente passa por momentos assim. Não está sozinho nisto.', 20],
      ['Agora pense no que diria a um bom amigo que estivesse a sentir o mesmo.', 30],
      ['Diga essas palavras a si mesmo, em silêncio. Por exemplo: estou a fazer o melhor que posso.', 30],
      ['Que eu seja paciente comigo. Que eu me trate com cuidado.', 30],
      ['Continue a respirar com a mão no peito, a receber esta gentileza.', 60],
      ['Se a tristeza ou a ansiedade durarem há semanas, falar com um profissional é também uma forma de cuidar de si.', 10],
      ['Quando estiver pronto, abra os olhos.', 3],
    ],
  },
  {
    id: 'caminhada',
    title: 'Caminhada consciente',
    collection: 'bemestar',
    minutes: 10,
    desc: 'De olhos abertos, a caminhar: cada passo como uma pausa.',
    ambient: 'nenhum',
    steps: [
      ['Esta meditação faz-se a caminhar, de olhos abertos. Escolha um caminho seguro e um ritmo calmo.', 6],
      ['Comece a andar devagar. Repare no pé a sair do chão… a avançar… e a pousar.', 40],
      ['Sinta o peso a passar de um pé para o outro.', 40],
      ['Agora junte a respiração: inspire em três passos, expire em três passos.', 50],
      ['Repare no que vê à sua volta: cores, formas, a luz. Sem dar nomes, só ver.', 50],
      ['Repare nos sons: passos, vento, vozes, pássaros.', 45],
      ['Sinta o ar na pele e a temperatura.', 40],
      ['Se a cabeça for para outro lado, volte aos pés. Passo a passo.', 60],
      ['Abrande ainda mais durante os últimos passos.', 40],
      ['Pare. Fique de pé uns segundos e sinta o corpo inteiro.', 20],
      ['Leve esta calma consigo para o resto do dia.', 3],
    ],
  },
];

export const meditationById = (id: string) => MEDITATIONS.find((m) => m.id === id);

/** Duração estimada (s): fala a ~2,2 palavras por segundo (voz lenta) + pausas. */
const speechSeconds = (m: Meditation) => m.steps.reduce((t, [txt]) => t + txt.split(/\s+/).length / 2.2, 0);
const pauseSeconds = (m: Meditation) => m.steps.reduce((t, [, p]) => t + p, 0);
/**
 * Fator das pausas para a sessão durar o que anuncia (ex.: 10 min são 10 min): os textos
 * mantêm-se e os silêncios para praticar esticam (ou encolhem) por igual.
 */
export const pauseScale = (m: Meditation) => Math.max(0.5, (m.minutes * 60 - speechSeconds(m)) / pauseSeconds(m));
/** Duração real da sessão no leitor (segundos). */
export const estimateSeconds = (m: Meditation) => Math.round(speechSeconds(m) + pauseSeconds(m) * pauseScale(m));

/** Sessão sugerida para este momento (manhã, pausa, noite; stress alto → acalmar). */
export function suggested(hour: number, stress?: number) {
  if ((stress ?? 0) >= 4) return 'ansiedade';
  if (hour >= 5 && hour < 10) return 'ritual';
  if (hour >= 21 || hour < 3) return 'desligar';
  if (hour >= 13 && hour < 18) return 'pausa';
  return 'presente';
}
