import { definePresenter } from '@/shared/presenter/model'

// Presenter notes for the purchasing reference. See docs/presenter.md.
const status = (en: string, ar: string) => ({
  guide: 'ref-procurement.status',
  text: { en, ar },
})

export default definePresenter({
  module: 'ref-procurement',
  screens: [
    {
      route: '/ref/procurement',
      tier: 'hero',
      title: { en: 'Purchasing: my work', ar: 'المشتريات: مهامي' },
      does: {
        en: 'Opens on what waits on you (to approve, to order, to receive, your drafts), then every requisition of the group with status tabs and search.',
        ar: 'تبدأ بما ينتظرك (للاعتماد، للطلب، للاستلام، مسوداتك)، ثم كل طلبات الشراء في المجموعة مع تبويبات الحالة والبحث.',
      },
      value: {
        en: 'Each hotel and cafe sees its next purchasing step without chasing anyone by phone.',
        ar: 'يرى كل فندق ومقهى خطوته التالية في الشراء دون ملاحقة أحد بالهاتف.',
      },
      show: [
        {
          en: 'The "My work" tiles change with the persona',
          ar: 'بطاقات «مهامي» تتغير مع الشخصية',
        },
        {
          en: 'Status tabs with live counts',
          ar: 'تبويبات الحالة وأعدادها المباشرة',
        },
        {
          en: 'Late needed-by dates are flagged in red',
          ar: 'تواريخ الحاجة المتأخرة مميزة بالأحمر',
        },
      ],
      wow: {
        en: 'Switch persona: the same list becomes an approver queue or a receiving queue.',
        ar: 'بدّل الشخصية: تصبح القائمة نفسها قائمة اعتماد أو قائمة استلام.',
      },
      terms: ['requisition', 'queue'],
      questions: [
        {
          q: {
            en: 'Does it scale to all our sites?',
            ar: 'هل يتسع لكل مواقعنا؟',
          },
          a: {
            en: 'Yes. Paging, counts and queues are computed on the server; the demo holds 220 requisitions.',
            ar: 'نعم. التقسيم والأعداد والقوائم تُحسب على الخادم، والعرض يحتوي 220 طلب شراء.',
          },
        },
      ],
      bets: [
        {
          claim: {
            en: 'Each site raises its own requisitions and receives its own deliveries.',
            ar: 'كل موقع يرفع طلبات الشراء الخاصة به ويستلم شحناته بنفسه.',
          },
          status: 'unconfirmed',
        },
      ],
    },
    {
      route: '/ref/procurement/new',
      tier: 'hero',
      title: { en: 'New requisition', ar: 'طلب شراء جديد' },
      does: {
        en: 'A multi-line requisition: catalog items with quantity and estimated price, the site, the needed-by date and a justification.',
        ar: 'طلب شراء متعدد البنود: أصناف من الكتالوج بالكمية والسعر التقديري، والموقع، وتاريخ الحاجة، والمبرر.',
      },
      value: {
        en: 'Requesters see the total and who must approve before they submit, so nothing comes back for missing details.',
        ar: 'يرى مقدم الطلب الإجمالي ومن يجب أن يعتمد قبل الإرسال، فلا يعود الطلب لنقص في التفاصيل.',
      },
      show: [
        {
          en: 'Add item searches the catalog on the server',
          ar: 'إضافة صنف تبحث في الكتالوج على الخادم',
        },
        {
          en: 'The approval hint switches to finance above 2,500',
          ar: 'تلميح الاعتماد يضيف المالية فوق 2,500',
        },
        {
          en: 'On a phone, lines become cards and the picker a sheet',
          ar: 'على الهاتف تصبح البنود بطاقات والمنتقي لوحة سفلية',
        },
      ],
      wow: {
        en: 'Type the quantity in Arabic digits: the total still adds up.',
        ar: 'اكتب الكمية بالأرقام العربية: يبقى الإجمالي صحيحًا.',
      },
      terms: ['requisition', 'approval-level'],
      questions: [
        {
          q: {
            en: 'Can people type free-text items?',
            ar: 'هل يمكن كتابة أصناف حرة؟',
          },
          a: {
            en: 'Not in this flow: lines come from the catalog so suppliers can quote on them. A "non-catalog item" line is a small addition.',
            ar: 'ليس في هذا المسار: البنود من الكتالوج ليقدم الموردون أسعارهم عليها. إضافة بند «خارج الكتالوج» تعديل صغير.',
          },
        },
      ],
      bets: [
        {
          claim: {
            en: 'Finance approves every requisition above 2,500.',
            ar: 'تعتمد المالية كل طلب شراء يزيد على 2,500.',
          },
          status: 'unconfirmed',
        },
      ],
    },
    {
      route: '/ref/procurement/$requisitionId',
      tier: 'hero',
      title: { en: 'The requisition document', ar: 'مستند طلب الشراء' },
      does: {
        en: 'One page for the whole life of a purchase: progress, the next step and its owner, the approval chain, three supplier quotes, the purchase order, deliveries and history.',
        ar: 'صفحة واحدة لكامل رحلة الشراء: التقدم، والخطوة التالية ومن يملكها، وسلسلة الاعتماد، وثلاثة عروض موردين، وأمر الشراء، والاستلام، والسجل.',
      },
      value: {
        en: 'Audit-ready buying: every decision has a name, a time and, when the cheapest quote is skipped, a reason.',
        ar: 'شراء جاهز للتدقيق: لكل قرار اسم ووقت، وسبب حين لا يُختار العرض الأرخص.',
      },
      show: [
        {
          en: 'Quotes side by side, cheapest and fastest marked',
          ar: 'العروض جنبًا إلى جنب مع تمييز الأرخص والأسرع',
        },
        {
          en: 'Receiving cannot exceed what is still open',
          ar: 'لا يمكن استلام أكثر من المتبقي',
        },
        {
          en: 'The printable purchase order',
          ar: 'أمر الشراء القابل للطباعة',
        },
      ],
      wow: {
        en: 'Pick the fastest quote: the system asks why before it lets you continue.',
        ar: 'اختر العرض الأسرع: يسألك النظام عن السبب قبل أن يسمح بالمتابعة.',
      },
      terms: ['quote', 'purchase-order', 'goods-receipt', 'approval-level'],
      questions: [
        {
          q: {
            en: 'Where do the quotes come from?',
            ar: 'من أين تأتي العروض؟',
          },
          a: {
            en: 'In the demo three suppliers answer automatically after approval. In production they come from your supplier portal or are entered by purchasing.',
            ar: 'في العرض يرد ثلاثة موردين تلقائيًا بعد الاعتماد. في التشغيل الفعلي تأتي من بوابة الموردين أو يدخلها قسم المشتريات.',
          },
        },
        {
          q: {
            en: 'What if a delivery is short?',
            ar: 'ماذا لو جاءت الشحنة ناقصة؟',
          },
          a: {
            en: 'Record what arrived; the order stays partially received until the rest comes.',
            ar: 'سجّل ما وصل، ويبقى الأمر مستلمًا جزئيًا حتى يصل الباقي.',
          },
        },
      ],
      bets: [
        {
          claim: {
            en: 'Three quotes are required for every order.',
            ar: 'ثلاثة عروض مطلوبة لكل أمر شراء.',
          },
          status: 'unconfirmed',
        },
      ],
    },
    {
      route: '/ref/procurement/$requisitionId/edit',
      tier: 'safe',
      title: { en: 'Edit a draft', ar: 'تعديل مسودة' },
      does: {
        en: 'The same form as a new requisition, for drafts only.',
        ar: 'نفس نموذج الطلب الجديد، للمسودات فقط.',
      },
      value: {
        en: 'Once submitted, a requisition cannot change under its approvers.',
        ar: 'بعد الإرسال لا يتغير الطلب أمام من يعتمده.',
      },
      show: [
        {
          en: 'Leaving with unsaved changes asks first',
          ar: 'المغادرة مع تغييرات غير محفوظة تطلب التأكيد أولًا',
        },
      ],
      terms: ['requisition'],
    },
  ],
  glossary: [
    {
      id: 'requisition',
      term: { en: 'Requisition', ar: 'طلب شراء' },
      meaning: {
        en: 'An internal request to buy items, before any supplier is involved.',
        ar: 'طلب داخلي لشراء أصناف، قبل التعامل مع أي مورد.',
      },
      example: {
        en: 'PR-24221: 40 bath towels and 6 induction hobs for the Garden Cafe.',
        ar: 'PR-24221: 40 منشفة حمام و6 مواقد حثية لمقهى الحديقة.',
      },
    },
    {
      id: 'queue',
      term: { en: 'My work', ar: 'مهامي' },
      meaning: {
        en: 'Requisitions waiting on the signed-in person, grouped by what they must do.',
        ar: 'طلبات الشراء التي تنتظر المستخدم الحالي، مجمعة حسب ما عليه فعله.',
      },
      example: {
        en: 'A manager sees 31 to approve; a site sees 12 to receive.',
        ar: 'يرى المدير 31 طلبًا للاعتماد، ويرى الموقع 12 للاستلام.',
      },
    },
    {
      id: 'approval-level',
      term: { en: 'Approval level', ar: 'مستوى الاعتماد' },
      meaning: {
        en: 'Who must approve: the department always, finance as well above 2,500.',
        ar: 'من يجب أن يعتمد: القسم دائمًا، والمالية أيضًا فوق 2,500.',
      },
      example: {
        en: 'A 2,660 order needs department, then finance approval.',
        ar: 'طلب بقيمة 2,660 يحتاج اعتماد القسم ثم المالية.',
      },
    },
    {
      id: 'quote',
      term: { en: 'Quote', ar: 'عرض سعر' },
      meaning: {
        en: 'A supplier price for every line, with delivery time and validity.',
        ar: 'سعر من المورد لكل بند، مع مدة التسليم والصلاحية.',
      },
      example: {
        en: 'Coastal Kitchen Supply: 2,431.50, delivers in 2 days.',
        ar: 'Coastal Kitchen Supply: 2,431.50، يسلّم خلال يومين.',
      },
    },
    {
      id: 'purchase-order',
      term: { en: 'Purchase order', ar: 'أمر شراء' },
      meaning: {
        en: 'The commitment sent to the chosen supplier at the quoted prices.',
        ar: 'الالتزام المرسل إلى المورد المختار بالأسعار المعروضة.',
      },
      example: {
        en: 'PO-31221 to Gulf Linen Trading.',
        ar: 'PO-31221 إلى Gulf Linen Trading.',
      },
    },
    {
      id: 'goods-receipt',
      term: { en: 'Goods receipt', ar: 'إشعار استلام' },
      meaning: {
        en: 'A record of what arrived against an order; several make up a partial delivery.',
        ar: 'تسجيل ما وصل مقابل أمر الشراء، وقد تتعدد للاستلام الجزئي.',
      },
      example: {
        en: 'GR-51000: 20 of 40 towels received.',
        ar: 'GR-51000: استُلمت 20 من 40 منشفة.',
      },
    },
  ],
  cycles: [
    {
      id: 'requisition-to-receipt',
      title: {
        en: 'From requisition to delivery',
        ar: 'من طلب الشراء إلى الاستلام',
      },
      summary: {
        en: 'A requester raises two lines and submits; a manager approves twice, picks the fastest quote with a reason and issues the order; the site receives part of it; the order prints.',
        ar: 'يرفع مقدم الطلب بندين ويرسل، يعتمد المدير مرتين ويختار العرض الأسرع مع ذكر السبب ويصدر الأمر، يستلم الموقع جزءًا منه، ثم يُطبع الأمر.',
      },
      steps: [
        {
          id: 'queues',
          persona: 'editor',
          route: '/ref/procurement',
          target: 'ref-procurement.queues',
          caption: {
            en: 'The requester starts from "My work".',
            ar: 'يبدأ مقدم الطلب من «مهامي».',
          },
          why: {
            en: 'Everyone starts from what waits on them.',
            ar: 'الجميع يبدأ مما ينتظره.',
          },
        },
        {
          id: 'new',
          target: 'ref-procurement.new',
          action: { type: 'click' },
          until: { route: '/ref/procurement/new' },
          caption: { en: 'Raise a new requisition.', ar: 'رفع طلب شراء جديد.' },
        },
        {
          id: 'title',
          target: 'ref-procurement.title',
          action: {
            type: 'fill',
            value: {
              en: 'Linen and kitchen kit for the spring season',
              ar: 'بياضات وأدوات مطبخ لموسم الربيع',
            },
          },
          caption: { en: 'Say what it is for.', ar: 'اذكر الغرض منه.' },
        },
        {
          id: 'site',
          target: 'ref-procurement.site',
          action: {
            type: 'choose',
            option: { en: 'Garden Cafe', ar: 'مقهى الحديقة' },
          },
          caption: {
            en: 'The site that receives the goods.',
            ar: 'الموقع الذي يستلم البضاعة.',
          },
        },
        {
          id: 'add-towels',
          target: 'ref-procurement.add-line',
          action: { type: 'click' },
          until: 'ref-procurement.line-item',
          caption: { en: 'Add the first item.', ar: 'إضافة الصنف الأول.' },
        },
        {
          id: 'pick-towels',
          target: 'ref-procurement.line-item',
          action: {
            type: 'choose',
            option: { en: 'Bath towel, 600 gsm', ar: 'منشفة حمام 600 غرام' },
          },
          caption: {
            en: 'Items come from the catalog, searched on the server.',
            ar: 'الأصناف من الكتالوج، والبحث على الخادم.',
          },
        },
        {
          id: 'towel-quantity',
          target: 'ref-procurement.line-quantity',
          action: { type: 'fill', value: '40' },
          caption: {
            en: 'Forty towels at the catalog price.',
            ar: 'أربعون منشفة بسعر الكتالوج.',
          },
        },
        {
          id: 'add-towel-line',
          target: 'ref-procurement.line-add',
          action: { type: 'click' },
          until: {
            guide: 'ref-procurement.lines',
            text: { en: 'Bath towel', ar: 'منشفة حمام' },
          },
          caption: {
            en: 'Add it to the requisition.',
            ar: 'إضافته إلى الطلب.',
          },
        },
        {
          id: 'add-hobs',
          target: 'ref-procurement.add-line',
          action: { type: 'click' },
          until: 'ref-procurement.line-item',
          caption: { en: 'A second item.', ar: 'صنف ثانٍ.' },
        },
        {
          id: 'pick-hobs',
          target: 'ref-procurement.line-item',
          action: {
            type: 'choose',
            option: { en: 'Induction hob, single', ar: 'موقد حثي مفرد' },
          },
          caption: {
            en: 'Induction hobs for the new menu.',
            ar: 'مواقد حثية للقائمة الجديدة.',
          },
        },
        {
          id: 'hob-quantity',
          target: 'ref-procurement.line-quantity',
          action: { type: 'fill', value: '6' },
          caption: { en: 'Six of them.', ar: 'ستة منها.' },
        },
        {
          id: 'add-hob-line',
          target: 'ref-procurement.line-add',
          action: { type: 'click' },
          until: {
            guide: 'ref-procurement.lines',
            text: { en: 'Induction hob', ar: 'موقد حثي' },
          },
          caption: {
            en: 'The total passes 2,500: finance will approve too.',
            ar: 'تجاوز الإجمالي 2,500: ستعتمد المالية أيضًا.',
          },
        },
        {
          id: 'approval-hint',
          target: 'ref-procurement.approval-hint',
          caption: {
            en: 'The requester knows who approves before submitting.',
            ar: 'يعرف مقدم الطلب من سيعتمد قبل الإرسال.',
          },
        },
        {
          id: 'save',
          target: 'ref-procurement.save',
          action: { type: 'click' },
          until: { route: '/ref/procurement/$requisitionId' },
          caption: { en: 'Save the draft.', ar: 'حفظ المسودة.' },
        },
        {
          id: 'submit',
          target: 'ref-procurement.submit',
          action: { type: 'click' },
          until: status('Waiting for approval', 'بانتظار الاعتماد'),
          caption: { en: 'Submit for approval.', ar: 'الإرسال للاعتماد.' },
        },
        {
          id: 'approve-department',
          persona: 'manager',
          target: 'ref-procurement.approve',
          action: { type: 'click' },
          until: 'confirm-action.confirm',
          caption: {
            en: 'The manager approves for the department.',
            ar: 'يعتمد المدير عن القسم.',
          },
          say: {
            en: 'Same screen, different persona: now the approve button appears.',
            ar: 'نفس الشاشة بشخصية مختلفة: الآن يظهر زر الاعتماد.',
          },
        },
        {
          id: 'confirm-department',
          target: 'confirm-action.confirm',
          action: { type: 'click' },
          until: {
            guide: 'ref-procurement.next',
            text: { en: 'Finance approval', ar: 'اعتماد المالية' },
          },
          caption: {
            en: 'Approval is recorded with a name and time.',
            ar: 'يُسجل الاعتماد بالاسم والوقت.',
          },
        },
        {
          id: 'approve-finance',
          target: 'ref-procurement.approve',
          action: { type: 'click' },
          until: 'confirm-action.confirm',
          caption: {
            en: 'Above 2,500, finance approves next.',
            ar: 'فوق 2,500 تعتمد المالية بعد ذلك.',
          },
        },
        {
          id: 'confirm-finance',
          target: 'confirm-action.confirm',
          action: { type: 'click' },
          until: status('Comparing quotes', 'مقارنة العروض'),
          caption: {
            en: 'Fully approved: three suppliers send quotes.',
            ar: 'اكتمل الاعتماد: ثلاثة موردين يرسلون عروضهم.',
          },
        },
        {
          id: 'quotes',
          target: 'ref-procurement.quotes',
          caption: {
            en: 'Quotes side by side, cheapest and fastest marked.',
            ar: 'العروض جنبًا إلى جنب مع تمييز الأرخص والأسرع.',
          },
        },
        {
          id: 'fastest',
          target: 'ref-procurement.quote-fastest',
          action: { type: 'click' },
          until: 'ref-procurement.choice-reason',
          caption: {
            en: 'The cafe opens on Friday: pick the fastest.',
            ar: 'يفتتح المقهى يوم الجمعة: اختر الأسرع.',
          },
        },
        {
          id: 'reason',
          target: 'ref-procurement.choice-reason',
          action: {
            type: 'fill',
            value: {
              en: 'The cafe reopens on Friday; the cheapest supplier delivers too late.',
              ar: 'يعاد افتتاح المقهى يوم الجمعة، والمورد الأرخص يسلّم متأخرًا.',
            },
          },
          caption: {
            en: 'Not the cheapest, so a reason is required.',
            ar: 'ليس الأرخص، لذا يلزم ذكر السبب.',
          },
        },
        {
          id: 'choose',
          target: 'ref-procurement.choose',
          action: { type: 'click' },
          until: 'ref-procurement.issue',
          caption: { en: 'Choose the supplier.', ar: 'اختيار المورد.' },
        },
        {
          id: 'issue',
          target: 'ref-procurement.issue',
          action: { type: 'click' },
          until: 'confirm-action.confirm',
          caption: {
            en: 'Turn it into a purchase order.',
            ar: 'تحويله إلى أمر شراء.',
          },
        },
        {
          id: 'confirm-order',
          target: 'confirm-action.confirm',
          action: { type: 'click' },
          until: status('Ordered', 'تم الطلب'),
          caption: {
            en: 'The order goes to the supplier.',
            ar: 'يُرسل الأمر إلى المورد.',
          },
        },
        {
          id: 'receive-quantity',
          persona: 'editor',
          target: 'ref-procurement.receive-qty',
          action: { type: 'fill', value: '20' },
          caption: {
            en: 'The site counts what arrived: 20 of 40 towels.',
            ar: 'يعدّ الموقع ما وصل: 20 من 40 منشفة.',
          },
        },
        {
          id: 'receive',
          target: 'ref-procurement.receive',
          action: { type: 'click' },
          until: status('Partially received', 'استلام جزئي'),
          caption: {
            en: 'A partial delivery keeps the rest open.',
            ar: 'الاستلام الجزئي يبقي الباقي مفتوحًا.',
          },
        },
        {
          id: 'print',
          target: 'ref-procurement.print',
          action: { type: 'click' },
          until: 'ref-procurement.po',
          caption: {
            en: 'Print the purchase order.',
            ar: 'طباعة أمر الشراء.',
          },
        },
        {
          id: 'order-document',
          target: 'ref-procurement.po',
          caption: {
            en: 'A clean order with lines, prices, terms and signatures.',
            ar: 'أمر شراء واضح بالبنود والأسعار والشروط والتوقيعات.',
          },
        },
      ],
    },
  ],
})
