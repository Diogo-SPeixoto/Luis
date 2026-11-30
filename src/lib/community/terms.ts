// Regulamento da Nature Explore Comunidade — RASCUNHO PARA REVISÃO JURÍDICA.
// Não ative comercialmente o programa antes da revisão por advogado (consumidor, tributário,
// contratual, turismo e LGPD). {rate}, {days} e {minPayout} vêm das configurações do programa.

type Section = { title: string; paragraphs: string[] };

export const TERMS: Record<"pt" | "en", Section[]> = {
  pt: [
    {
      title: "1. O que é o programa",
      paragraphs: [
        "A Nature Explore Comunidade permite que pessoas cadastradas divulguem hospedagens e experiências da plataforma por meio de um link exclusivo e recebam recompensas quando a indicação resultar em uma hospedagem concluída e paga.",
        "A participação é gratuita, voluntária e não cria vínculo empregatício, societário ou de representação comercial com a Nature Explore.",
      ],
    },
    {
      title: "2. Categorias de participantes",
      paragraphs: [
        "Explorador: aberta a qualquer pessoa maior de 18 anos com conta na plataforma, mesmo sem reservas anteriores.",
        "Embaixador: concedida automaticamente após a primeira hospedagem concluída pela plataforma ou manualmente pela administração. Identifica a experiência como verificada e pode dar acesso a campanhas e convites especiais.",
        "Criador Parceiro: concedida somente após aprovação manual da Nature Explore, considerando qualidade do conteúdo, afinidade com a marca, audiência, engajamento e potencial de conversão. A aprovação pode ser revista a qualquer tempo.",
        "Hospedagem por permuta, remuneração por produção audiovisual e comissão por indicação são relações distintas, negociadas e registradas separadamente. Ser Criador Parceiro não garante hospedagem gratuita nem pagamento por conteúdo.",
      ],
    },
    {
      title: "3. Link exclusivo e atribuição",
      paragraphs: [
        "Cada participante recebe um link (e QR Code) exclusivo. Cada clique é registrado sem coleta de endereço IP; usamos um identificador anônimo do navegador.",
        "Regra de atribuição: vale o último clique em link de indicação feito no navegador da pessoa indicada, dentro de {days} dias. Se não houver clique válido no navegador, vale o link pelo qual a pessoa criou a conta, desde que o clique esteja dentro do mesmo prazo.",
        "Cada reserva gera no máximo uma comissão, para um único participante. Não há divisão entre indicadores.",
        "Não há autoindicação: reservas feitas pelo próprio participante, ou com o seu próprio link, não geram comissão.",
      ],
    },
    {
      title: "4. Comissão",
      paragraphs: [
        "A comissão-base é de {rate} sobre o valor elegível da hospedagem.",
        "Valor elegível: valor das diárias efetivamente pagas, já descontados descontos de membro, excluídos taxa de limpeza, experiências, kits, serviços adicionais e valores pagos com Créditos Nature, Bônus Nature ou créditos de clube, salvo regra comercial diferente publicada pela administração antes da reserva.",
        "A taxa e a base de cálculo ficam registradas no momento da reserva. Mudanças posteriores de regra não alteram comissões já geradas.",
        "Exemplo: reserva com R$ 1.000 de valor elegível gera R$ 45 de comissão.",
      ],
    },
    {
      title: "5. Validação, cancelamento e reembolso",
      paragraphs: [
        "A comissão fica pendente e só é liberada depois que (a) a hospedagem é concluída e (b) o pagamento é validado pela Nature Explore.",
        "Reservas recusadas ou canceladas não geram comissão. Em reembolso parcial, a comissão é recalculada proporcionalmente ao valor reembolsado.",
        "Se o cancelamento ou reembolso ocorrer depois que a comissão já foi paga ou convertida, o caso será analisado individualmente, sem retirada automática de valores.",
        "A Nature Explore pode colocar uma comissão em análise (contestada) em caso de suspeita de fraude ou irregularidade, informando o participante. Durante a análise, a comissão não pode ser sacada nem convertida.",
      ],
    },
    {
      title: "6. Recebimento via Pix",
      paragraphs: [
        "Comissões disponíveis podem ser pagas via Pix para a chave cadastrada pelo próprio participante, que é responsável por informá-la corretamente. Valor mínimo por pedido: {minPayout}.",
        "Comissões em dinheiro não têm vencimento. Cada pagamento é registrado com data, valor, reservas de origem e comprovante.",
        "Aspectos tributários (como eventual retenção de impostos, emissão de documentos fiscais e declaração de rendimentos) dependem de análise contábil e jurídica e serão informados antes da ativação comercial do programa.",
      ],
    },
    {
      title: "7. Créditos Nature",
      paragraphs: [
        "O participante pode, por escolha expressa, converter uma comissão disponível em Créditos Nature, na proporção de R$ 1 em crédito para cada R$ 1 convertido. A conversão nunca é automática e não pode ser desfeita.",
        "Créditos Nature são usados em hospedagens e experiências elegíveis da plataforma, não têm vencimento, não podem ser sacados nem transferidos e mantêm vínculo com a comissão que lhes deu origem.",
      ],
    },
    {
      title: "8. Bônus Nature (campanhas)",
      paragraphs: [
        "Bônus Nature são benefícios promocionais adicionais concedidos em campanhas específicas. Não se confundem com a comissão, não podem ser sacados e podem ter validade.",
        "As condições de cada campanha (valor ou percentual, público, hospedagens elegíveis, período, orçamento e validade do bônus) são informadas antes da concessão. Cada lote registra campanha, valor, data de concessão e vencimento.",
        "Avisamos no painel 30 e 7 dias antes do vencimento. A validade de um bônus já concedido não será reduzida nem o benefício cancelado unilateralmente, salvo nas hipóteses deste regulamento (como fraude) e na forma da lei.",
        "Campanhas têm orçamento limitado: esgotado o orçamento ou atingido o limite por participante, novas concessões daquela campanha podem não ocorrer.",
      ],
    },
    {
      title: "9. Uso no pedido de reserva e restituição",
      paragraphs: [
        "No pedido de reserva, o participante pode usar parte ou todo o saldo de Créditos e Bônus Nature, combinado com pagamento convencional, até o valor da reserva, em hospedagens que aceitam a carteira.",
        "Os Bônus Nature com vencimento mais próximo são consumidos primeiro; depois, os Créditos Nature.",
        "Se a reserva for recusada ou cancelada, os valores usados voltam à carteira na mesma natureza (crédito como crédito, bônus como bônus). Bônus devolvido já vencido ou a menos de 30 dias do vencimento recebe 30 dias de validade a partir da devolução. Em reembolso parcial, a devolução é proporcional. Os direitos do consumidor previstos em lei prevalecem sobre esta regra.",
      ],
    },
    {
      title: "10. Condutas não permitidas",
      paragraphs: [
        "Não é permitido: autoindicação; criar contas falsas; envio de mensagens não solicitadas (spam); anúncios pagos usando a marca Nature Explore sem autorização; informações enganosas sobre hospedagens, preços ou benefícios; qualquer forma de fraude.",
        "Nesses casos, a Nature Explore pode suspender a participação e cancelar comissões ou bônus relacionados à conduta irregular, após análise e com comunicação ao participante.",
      ],
    },
    {
      title: "11. Dados pessoais (LGPD)",
      paragraphs: [
        "Tratamos dados de cadastro, cliques (sem IP), indicações, reservas atribuídas e chave Pix exclusivamente para operar o programa, pagar recompensas, prevenir fraudes e cumprir obrigações legais.",
        "O participante vê apenas o primeiro nome e a inicial do sobrenome das pessoas indicadas. Registros financeiros são mantidos pelo prazo exigido em lei, mesmo após a saída do programa.",
        "Direitos do titular (acesso, correção, eliminação, portabilidade) podem ser exercidos pelos canais de atendimento da Nature Explore.",
      ],
    },
    {
      title: "12. Saída e alterações",
      paragraphs: [
        "O participante pode sair do programa a qualquer momento pelo painel. Comissões e créditos já conquistados continuam seus.",
        "Este regulamento pode ser atualizado; mudanças valem para indicações futuras e não alteram condições de comissões e benefícios já adquiridos. A versão vigente fica sempre disponível nesta página.",
      ],
    },
  ],
  en: [
    {
      title: "1. What the program is",
      paragraphs: [
        "The Nature Explore Community lets registered people promote stays and experiences on the platform through an exclusive link and receive rewards when a referral results in a completed, paid stay.",
        "Participation is free and voluntary and creates no employment, partnership or sales-agency relationship with Nature Explore.",
      ],
    },
    {
      title: "2. Participant categories",
      paragraphs: [
        "Explorer: open to anyone 18 or older with a platform account, even without previous bookings.",
        "Ambassador: granted automatically after the first completed stay on the platform, or manually by the admin team. Marks the experience as verified and may give access to special campaigns and invitations.",
        "Partner Creator: granted only after manual approval by Nature Explore, considering content quality, brand fit, audience, engagement and conversion potential. Approval may be reviewed at any time.",
        "Hosted stays (exchange), payment for audiovisual production and referral commission are separate relationships, negotiated and recorded separately. Being a Partner Creator does not guarantee free stays or payment for content.",
      ],
    },
    {
      title: "3. Exclusive link and attribution",
      paragraphs: [
        "Each participant gets an exclusive link (and QR code). Each click is recorded without collecting IP addresses; we use an anonymous browser identifier.",
        "Attribution rule: the last referral-link click made in the referred person's browser within {days} days counts. Without a valid click in the browser, the link through which the person created their account counts, as long as that click is within the same period.",
        "Each booking generates at most one commission, for a single participant. Commissions are not split.",
        "No self-referral: bookings made by the participant, or through their own link, do not generate commission.",
      ],
    },
    {
      title: "4. Commission",
      paragraphs: [
        "The base commission is {rate} of the eligible stay value.",
        "Eligible value: the nightly rates actually paid, after member discounts, excluding cleaning fees, experiences, kits, extra services and amounts paid with Nature Credits, Nature Bonus or club credits, unless a different commercial rule is published by the admin team before the booking.",
        "The rate and base are recorded at booking time. Later rule changes do not affect commissions already generated.",
        "Example: a booking with R$ 1,000 of eligible value generates a R$ 45 commission.",
      ],
    },
    {
      title: "5. Validation, cancellation and refunds",
      paragraphs: [
        "The commission stays pending and is released only after (a) the stay is completed and (b) payment is validated by Nature Explore.",
        "Declined or canceled bookings generate no commission. With partial refunds, the commission is recalculated in proportion to the refunded amount.",
        "If a cancellation or refund happens after the commission was paid or converted, the case is reviewed individually, with no automatic clawback.",
        "Nature Explore may put a commission under review (contested) if fraud or irregularity is suspected, informing the participant. While under review, it can't be paid out or converted.",
      ],
    },
    {
      title: "6. Payment via Pix",
      paragraphs: [
        "Available commissions can be paid via Pix to the key registered by the participant, who is responsible for entering it correctly. Minimum per request: {minPayout}.",
        "Cash commissions never expire. Each payment is recorded with date, amount, originating bookings and receipt.",
        "Tax aspects (such as possible withholding, invoices and income reporting) depend on accounting and legal review and will be disclosed before the program's commercial launch.",
      ],
    },
    {
      title: "7. Nature Credits",
      paragraphs: [
        "Participants may, by express choice, convert an available commission into Nature Credits at R$ 1 of credit for each R$ 1 converted. Conversion is never automatic and can't be undone.",
        "Nature Credits are used on eligible platform stays and experiences, never expire, can't be withdrawn or transferred, and stay linked to the commission they came from.",
      ],
    },
    {
      title: "8. Nature Bonus (campaigns)",
      paragraphs: [
        "Nature Bonus are additional promotional benefits granted in specific campaigns. They are not commission, can't be withdrawn and may expire.",
        "Each campaign's conditions (amount or percentage, audience, eligible stays, period, budget and bonus validity) are disclosed before granting. Each batch records campaign, amount, grant date and expiry date.",
        "We notify you on your dashboard 30 and 7 days before expiry. The validity of a bonus already granted will not be shortened and the benefit won't be unilaterally canceled, except as provided in these rules (such as fraud) and by law.",
        "Campaigns have a limited budget: once the budget or per-participant cap is reached, further grants from that campaign may not happen.",
      ],
    },
    {
      title: "9. Use on booking requests and restitution",
      paragraphs: [
        "On a booking request, participants can use part or all of their Nature Credits and Bonus, combined with regular payment, up to the booking amount, at stays that accept the wallet.",
        "Nature Bonus expiring soonest is used first; then Nature Credits.",
        "If the booking is declined or canceled, the amounts used return to the wallet with the same nature (credit as credit, bonus as bonus). Returned bonus that has expired or expires within 30 days gets 30 days of validity from the return date. Partial refunds are returned proportionally. Consumer rights provided by law prevail over this rule.",
      ],
    },
    {
      title: "10. Prohibited conduct",
      paragraphs: [
        "Not allowed: self-referral; fake accounts; unsolicited messages (spam); paid ads using the Nature Explore brand without authorization; misleading information about stays, prices or benefits; any form of fraud.",
        "In such cases Nature Explore may suspend participation and cancel commissions or bonuses related to the irregular conduct, after review and with notice to the participant.",
      ],
    },
    {
      title: "11. Personal data (Brazil's LGPD)",
      paragraphs: [
        "We process registration data, clicks (no IP), referrals, attributed bookings and Pix keys only to run the program, pay rewards, prevent fraud and meet legal obligations.",
        "Participants see only the first name and last-name initial of the people they referred. Financial records are kept for the period required by law, even after leaving the program.",
        "Data subject rights (access, correction, deletion, portability) can be exercised through Nature Explore's support channels.",
      ],
    },
    {
      title: "12. Leaving and changes",
      paragraphs: [
        "Participants can leave the program at any time from their dashboard. Commissions and credits already earned remain theirs.",
        "These rules may be updated; changes apply to future referrals and don't alter conditions of commissions and benefits already earned. The current version is always available on this page.",
      ],
    },
  ],
};
