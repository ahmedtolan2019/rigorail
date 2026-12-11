import { definePresenter } from '@/shared/presenter/model'

// Presenter notes for the counter reference. See docs/presenter.md.
export default definePresenter({
  module: 'ref-counter',
  screens: [
    {
      route: '/ref/counter',
      tier: 'hero',
      title: { en: 'Counter', ar: 'نقطة البيع' },
      does: {
        en: 'The till: scan or search items, tap to add, adjust quantities and discounts, then take cash, card or a split and print the receipt.',
        ar: 'شاشة الكاشير: امسح الرمز أو ابحث، اضغط للإضافة، عدّل الكميات والخصومات، ثم استلم نقدًا أو بطاقة أو الاثنين واطبع الإيصال.',
      },
      value: {
        en: 'A queue moves faster when the cashier never hunts for a button, and the drawer balances because large cash is counted twice.',
        ar: 'يتحرك الطابور أسرع حين لا يبحث الكاشير عن زر، ويتطابق الدرج لأن المبالغ النقدية الكبيرة تُعدّ مرتين.',
      },
      show: [
        {
          en: 'Type an item code and press Enter, like a barcode scanner',
          ar: 'اكتب رمز صنف واضغط Enter، كما يفعل قارئ الباركود',
        },
        {
          en: 'The change due as the largest figure in the payment',
          ar: 'الباقي للعميل كأكبر رقم في شاشة الدفع',
        },
        {
          en: 'On a phone: the sale bar opens the cart as a sheet',
          ar: 'على الهاتف: شريط البيع يفتح السلة كلوحة سفلية',
        },
      ],
      wow: {
        en: 'Hand over 750 for a 726 sale: the app asks "did you take the money?" before it records anything.',
        ar: 'ادفع 750 لبيع بقيمة 726: يسأل التطبيق «هل استلمت المبلغ؟» قبل تسجيل أي شيء.',
      },
      terms: ['ref-counter.tender', 'ref-counter.change'],
      questions: [
        {
          q: {
            en: 'Does it work with our barcode scanners?',
            ar: 'هل يعمل مع أجهزة قراءة الباركود لدينا؟',
          },
          a: {
            en: 'Scanners type the code and press Enter; the search field adds the item on Enter. Press / or F2 to put the cursor there.',
            ar: 'أجهزة القراءة تكتب الرمز وتضغط Enter، وحقل البحث يضيف الصنف عند Enter. اضغط / أو F2 لوضع المؤشر فيه.',
          },
        },
        {
          q: {
            en: 'Can a cashier give any discount?',
            ar: 'هل يمكن للكاشير منح أي خصم؟',
          },
          a: {
            en: 'Up to 20% of a line. The limit is a business rule, enforced again by the server.',
            ar: 'حتى 20% من البند. الحد قاعدة عمل، ويطبقها الخادم مرة أخرى.',
          },
        },
      ],
      bets: [
        {
          claim: {
            en: 'Cash from 500 upwards is counted twice before it is recorded.',
            ar: 'النقد من 500 فما فوق يُعدّ مرتين قبل تسجيله.',
          },
          status: 'unconfirmed',
        },
        {
          claim: {
            en: 'Line discounts are capped at 20%.',
            ar: 'الحد الأقصى لخصم البند 20%.',
          },
          status: 'unconfirmed',
        },
      ],
    },
    {
      route: '/ref/counter/sales',
      tier: 'hero',
      title: { en: 'Sales', ar: 'المبيعات' },
      does: {
        en: "Today's receipts and the history behind them: totals, the average receipt and refunds at a glance, filtered by period and payment method.",
        ar: 'إيصالات اليوم وما قبلها: الإجمالي ومتوسط الإيصال والمبالغ المردودة بنظرة واحدة، مع التصفية حسب الفترة وطريقة الدفع.',
      },
      value: {
        en: 'The shift lead answers "how are we doing today?" without a spreadsheet, and finds any receipt for a return in seconds.',
        ar: 'يجيب مسؤول الوردية عن «كيف حالنا اليوم؟» دون جدول بيانات، ويجد أي إيصال للإرجاع في ثوانٍ.',
      },
      show: [
        {
          en: 'The figures change with the period tabs',
          ar: 'الأرقام تتغير مع تبويبات الفترة',
        },
        {
          en: 'Filter to split payments',
          ar: 'صفِّ المبيعات المدفوعة بطريقتين',
        },
        {
          en: 'Search by receipt number, cashier or item',
          ar: 'ابحث برقم الإيصال أو الكاشير أو الصنف',
        },
      ],
      terms: ['ref-counter.receipt'],
    },
    {
      route: '/ref/counter/sales/$saleId',
      tier: 'hero',
      title: { en: 'Sale and returns', ar: 'البيع والمرتجعات' },
      does: {
        en: 'One receipt: what was bought, how it was paid, its history, a reprint, and returns that refund exactly what was paid.',
        ar: 'إيصال واحد: ما تم شراؤه وكيف دُفع وسجله، وإعادة الطباعة، والمرتجعات التي ترد بالضبط ما دُفع.',
      },
      value: {
        en: 'Returns can never refund more than was sold, and a discount is shared fairly across returned units.',
        ar: 'لا يمكن أن ترد المرتجعات أكثر مما بيع، ويتوزع الخصم بعدل على القطع المرتجعة.',
      },
      show: [
        {
          en: 'Return one unit of a line with two',
          ar: 'أرجع قطعة واحدة من بند فيه قطعتان',
        },
        {
          en: 'The refund confirmation in its own colour',
          ar: 'تأكيد رد المبلغ بلونه الخاص',
        },
        {
          en: 'The return receipt on the 80 mm roll',
          ar: 'إيصال الإرجاع على لفافة 80 مم',
        },
      ],
      terms: ['ref-counter.return'],
      questions: [
        {
          q: {
            en: 'Can a card sale be refunded in cash?',
            ar: 'هل يمكن رد بيع بالبطاقة نقدًا؟',
          },
          a: {
            en: 'Yes; cash is always offered. A card refund is offered only when a card paid for the sale.',
            ar: 'نعم، النقد متاح دائمًا. ورد البطاقة متاح فقط إذا دُفع البيع ببطاقة.',
          },
        },
      ],
      bets: [
        {
          claim: {
            en: 'Returns are accepted against the original receipt only.',
            ar: 'تُقبل المرتجعات بالإيصال الأصلي فقط.',
          },
          status: 'unconfirmed',
        },
      ],
    },
  ],
  glossary: [
    {
      id: 'ref-counter.tender',
      term: { en: 'Tendered', ar: 'المبلغ المستلم' },
      meaning: {
        en: 'The cash the customer hands over, before change.',
        ar: 'النقد الذي يسلمه العميل قبل الباقي.',
      },
      example: {
        en: '750.00 for a 726.00 sale',
        ar: '750.00 لبيع بقيمة 726.00',
      },
    },
    {
      id: 'ref-counter.change',
      term: { en: 'Change due', ar: 'الباقي للعميل' },
      meaning: {
        en: 'Tendered minus the cash part of the sale.',
        ar: 'المبلغ المستلم ناقص الجزء النقدي من البيع.',
      },
      example: { en: '24.00', ar: '24.00' },
    },
    {
      id: 'ref-counter.receipt',
      term: { en: 'Receipt number', ar: 'رقم الإيصال' },
      meaning: {
        en: 'The printed reference of a sale, used to find it for a return.',
        ar: 'المرجع المطبوع للبيع، ويُستخدم للعثور عليه عند الإرجاع.',
      },
      example: { en: 'SL-20237', ar: 'SL-20237' },
    },
    {
      id: 'ref-counter.return',
      term: { en: 'Return', ar: 'إرجاع' },
      meaning: {
        en: 'Units brought back against a receipt, refunded at the price paid.',
        ar: 'قطع تعود مقابل إيصال، ويُرد ثمنها بالسعر المدفوع.',
      },
      example: { en: 'RT-3120: one kettle', ar: 'RT-3120: غلاية واحدة' },
    },
  ],
  cycles: [
    {
      id: 'ref-counter.sale',
      title: { en: 'A sale and a return', ar: 'بيع ثم إرجاع' },
      summary: {
        en: 'A cashier rings up two items, takes large cash with a double check, prints the receipt, then takes one item back with a refund.',
        ar: 'يسجل الكاشير صنفين، ويستلم مبلغًا نقديًا كبيرًا مع تأكيد إضافي، ويطبع الإيصال، ثم يستلم صنفًا مرتجعًا ويرد ثمنه.',
      },
      steps: [
        {
          id: 'open',
          persona: 'editor',
          route: '/ref/counter',
          target: 'ref-counter.search',
          caption: {
            en: 'The cashier opens the counter.',
            ar: 'يفتح الكاشير نقطة البيع.',
          },
          say: {
            en: 'One field for scanning and searching; the cursor is always one key away.',
            ar: 'حقل واحد للمسح والبحث، والمؤشر دائمًا على بعد زر واحد.',
          },
        },
        {
          id: 'search',
          target: 'ref-counter.search',
          action: { type: 'fill', value: { en: 'kettle', ar: 'غلاية' } },
          caption: {
            en: 'They search for a kettle by name.',
            ar: 'يبحث عن غلاية بالاسم.',
          },
        },
        {
          id: 'kettle',
          target: {
            guide: 'ref-counter.item',
            text: { en: 'Electric kettle, black', ar: 'غلاية كهربائية، أسود' },
          },
          action: { type: 'click' },
          caption: {
            en: 'One tap adds it to the sale.',
            ar: 'ضغطة واحدة تضيفه إلى البيع.',
          },
        },
        {
          id: 'scan',
          target: 'ref-counter.search',
          action: { type: 'fill', value: '62010002' },
          until: 'ref-counter.code-match',
          caption: {
            en: 'They scan a television by its code.',
            ar: 'يمسح رمز تلفاز.',
          },
          why: {
            en: 'An exact code jumps to the top; a scanner adds it on Enter.',
            ar: 'الرمز المطابق يظهر أولًا، وقارئ الباركود يضيفه عند Enter.',
          },
        },
        {
          id: 'tv',
          target: 'ref-counter.code-match',
          action: { type: 'click' },
          caption: {
            en: 'The matching item goes into the sale.',
            ar: 'يدخل الصنف المطابق إلى البيع.',
          },
        },
        {
          id: 'cart',
          target: 'ref-counter.cart',
          action: { type: 'click' },
          until: 'ref-counter.increase',
          caption: {
            en: 'The current sale: lines, quantities and the total.',
            ar: 'البيع الحالي: البنود والكميات والإجمالي.',
          },
        },
        {
          id: 'quantity',
          target: 'ref-counter.increase',
          action: { type: 'click' },
          caption: {
            en: 'The customer wants two kettles.',
            ar: 'يريد العميل غلايتين.',
          },
          why: {
            en: 'Quantities stop at what is on the shelf.',
            ar: 'تتوقف الكميات عند المتوفر على الرف.',
          },
        },
        {
          id: 'pay',
          target: 'ref-counter.pay',
          action: { type: 'click' },
          until: 'ref-counter.tendered',
          caption: { en: 'They take payment.', ar: 'يستلم الدفع.' },
        },
        {
          id: 'tendered',
          target: 'ref-counter.tendered',
          action: { type: 'fill', value: '750' },
          caption: {
            en: 'The customer hands over 750 in cash; the change due appears.',
            ar: 'يسلم العميل 750 نقدًا، فيظهر الباقي.',
          },
        },
        {
          id: 'take',
          target: 'ref-counter.take',
          action: { type: 'click' },
          until: 'amount-confirm.acknowledge',
          caption: {
            en: 'Large cash asks a question first.',
            ar: 'المبلغ النقدي الكبير يطرح سؤالًا أولًا.',
          },
          say: {
            en: 'Most drawer gaps come from cash nobody counted twice.',
            ar: 'معظم فروقات الدرج تأتي من نقد لم يُعدّ مرتين.',
          },
        },
        {
          id: 'counted',
          target: 'amount-confirm.acknowledge',
          action: { type: 'click' },
          caption: {
            en: 'The cashier confirms they counted it.',
            ar: 'يؤكد الكاشير أنه عدّ المبلغ.',
          },
        },
        {
          id: 'record',
          target: 'amount-confirm.confirm',
          action: { type: 'click' },
          until: 'ref-counter.new-sale',
          caption: {
            en: 'The sale is recorded and the receipt is ready to print.',
            ar: 'يُسجل البيع ويصبح الإيصال جاهزًا للطباعة.',
          },
        },
        {
          id: 'next',
          target: 'ref-counter.new-sale',
          action: { type: 'click' },
          until: 'ref-counter.search',
          caption: {
            en: 'Next customer: a clean sale.',
            ar: 'العميل التالي: بيع جديد.',
          },
        },
        {
          id: 'history',
          route: '/ref/counter/sales',
          target: 'ref-counter.sale',
          caption: {
            en: 'Later, the customer brings a kettle back. The sale is at the top of today.',
            ar: 'لاحقًا يعيد العميل غلاية. البيع في أعلى قائمة اليوم.',
          },
        },
        {
          id: 'open-sale',
          target: 'ref-counter.sale',
          action: { type: 'click' },
          until: { route: '/ref/counter/sales/$saleId' },
          caption: { en: 'They open the receipt.', ar: 'يفتح الإيصال.' },
        },
        {
          id: 'return',
          target: 'ref-counter.return',
          action: { type: 'click' },
          until: 'ref-counter.return-increase',
          caption: { en: 'They start a return.', ar: 'يبدأ الإرجاع.' },
        },
        {
          id: 'pick',
          target: 'ref-counter.return-increase',
          action: { type: 'click' },
          caption: {
            en: 'One kettle comes back; the refund follows the price paid.',
            ar: 'تعود غلاية واحدة، والمبلغ المردود حسب السعر المدفوع.',
          },
          why: {
            en: 'Nobody can return more than was sold.',
            ar: 'لا يمكن لأحد إرجاع أكثر مما بيع.',
          },
        },
        {
          id: 'refund',
          target: 'ref-counter.refund',
          action: { type: 'click' },
          until: 'amount-confirm.acknowledge',
          caption: {
            en: 'Money leaving the till is confirmed too.',
            ar: 'المال الخارج من الدرج يُؤكد أيضًا.',
          },
        },
        {
          id: 'handed',
          target: 'amount-confirm.acknowledge',
          action: { type: 'click' },
          caption: {
            en: 'They hand the refund over and tick it.',
            ar: 'يسلّم المبلغ ويؤكد ذلك.',
          },
        },
        {
          id: 'returned',
          target: 'amount-confirm.confirm',
          action: { type: 'click' },
          until: 'ref-counter.receipt',
          caption: {
            en: 'The return is recorded, with its own receipt.',
            ar: 'يُسجل الإرجاع ومعه إيصاله الخاص.',
          },
        },
        {
          id: 'receipt',
          target: 'ref-counter.receipt',
          caption: {
            en: 'The 80 mm return receipt, ready for the printer.',
            ar: 'إيصال الإرجاع بعرض 80 مم، جاهز للطابعة.',
          },
        },
      ],
    },
  ],
})
