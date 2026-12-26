import { definePresenter } from '@/shared/presenter/model'

// Presenter notes for the requests workflow. See docs/presenter.md.
export default definePresenter({
  module: 'requests',
  screens: [
    {
      route: '/requests',
      tier: 'hero',
      title: { en: 'Requests list', ar: 'قائمة الطلبات' },
      does: {
        en: 'Every purchase request in the workspace, filterable by status, category, owner and date, with saved views and Excel export.',
        ar: 'جميع طلبات الشراء في مساحة العمل، مع التصفية حسب الحالة والفئة والمسؤول والتاريخ، وعروض محفوظة وتصدير إلى Excel.',
      },
      value: {
        en: 'Nobody asks "where is my request?" anymore: everyone sees what is waiting and on whom.',
        ar: 'لن يسأل أحد بعد الآن «أين طلبي؟»: الجميع يرى ما ينتظر ولدى من.',
      },
      show: [
        {
          en: 'The status tabs with live counts',
          ar: 'تبويبات الحالة وأعدادها المباشرة',
        },
        {
          en: 'Filters and a saved view such as "Waiting for approval"',
          ar: 'عوامل التصفية وعرض محفوظ مثل «بانتظار الاعتماد»',
        },
        {
          en: 'Export to Excel with the same filters',
          ar: 'التصدير إلى Excel بنفس عوامل التصفية',
        },
      ],
      wow: {
        en: 'Filters live in the link: copy the URL and a colleague sees exactly the same list.',
        ar: 'التصفية محفوظة في الرابط: انسخه وسيرى زميلك القائمة نفسها تمامًا.',
      },
      terms: ['request', 'reference', 'status'],
      questions: [
        {
          q: {
            en: 'Can it handle thousands of requests?',
            ar: 'هل يتحمل آلاف الطلبات؟',
          },
          a: {
            en: 'Yes. Paging, filtering and counting happen on the server, so the list stays fast at any size.',
            ar: 'نعم. التقسيم إلى صفحات والتصفية والعد تتم على الخادم، فتبقى القائمة سريعة مهما كبرت.',
          },
        },
      ],
      bets: [
        {
          claim: {
            en: 'Requests are grouped into five categories: equipment, software, training, services and facilities.',
            ar: 'تنقسم الطلبات إلى خمس فئات: معدات، برمجيات، تدريب، خدمات، ومرافق.',
          },
          status: 'unconfirmed',
        },
      ],
    },
    {
      route: '/requests/new',
      tier: 'hero',
      title: { en: 'New request', ar: 'طلب جديد' },
      does: {
        en: 'A short form for title, category, amount and description, checked against the workspace spending limit before saving.',
        ar: 'نموذج قصير للعنوان والفئة والمبلغ والوصف، يتحقق من حد الصرف في مساحة العمل قبل الحفظ.',
      },
      value: {
        en: 'Requests arrive complete and within limits, so approvers stop sending them back.',
        ar: 'تصل الطلبات مكتملة وضمن حد الصرف، فلا يضطر المعتمدون إلى إعادتها.',
      },
      show: [
        {
          en: 'The amount limit hint under the amount',
          ar: 'تلميح حد الصرف أسفل حقل المبلغ',
        },
        {
          en: 'Leaving with unsaved changes asks first',
          ar: 'مغادرة الصفحة مع تغييرات غير محفوظة تطلب تأكيدًا',
        },
      ],
      terms: ['request', 'spending-limit'],
      bets: [
        {
          claim: {
            en: 'Each workspace has one spending limit per request (5,000 in North).',
            ar: 'لكل مساحة عمل حد صرف واحد للطلب الواحد (5,000 في الشمال).',
          },
          status: 'unconfirmed',
        },
      ],
    },
    {
      route: '/requests/$requestId',
      tier: 'hero',
      title: { en: 'Request detail', ar: 'تفاصيل الطلب' },
      does: {
        en: 'One request with its amount, owner, attachments and approval progress, plus the one next action the current person may take.',
        ar: 'طلب واحد بمبلغه ومسؤوله ومرفقاته ومراحل اعتماده، مع الإجراء التالي الوحيد المسموح للمستخدم الحالي.',
      },
      value: {
        en: 'Approvers decide from one screen, and the system only offers what their role allows.',
        ar: 'يتخذ المعتمد قراره من شاشة واحدة، ولا يعرض النظام إلا ما يسمح به دوره.',
      },
      show: [
        { en: 'The workflow steps card', ar: 'بطاقة مراحل سير العمل' },
        {
          en: 'Approve asks for confirmation and shows what is affected',
          ar: 'الاعتماد يطلب تأكيدًا ويوضح ما سيتأثر',
        },
        { en: 'Print a signed copy', ar: 'طباعة نسخة للتوقيع' },
      ],
      wow: {
        en: 'Switch to the editor persona: the same screen hides approval automatically.',
        ar: 'بدّل إلى دور المحرر: الشاشة نفسها تخفي الاعتماد تلقائيًا.',
      },
      terms: ['approval', 'status', 'reference'],
      questions: [
        {
          q: {
            en: 'Can two managers approve the same request twice?',
            ar: 'هل يمكن لمديرين اعتماد الطلب نفسه مرتين؟',
          },
          a: {
            en: 'No. Every change carries the version it was based on; the second one is told the record changed.',
            ar: 'لا. كل تعديل يحمل الإصدار الذي بُني عليه، ويُبلَّغ الثاني بأن السجل تغيّر.',
          },
        },
      ],
    },
    {
      route: '/requests/$requestId/edit',
      tier: 'safe',
      title: { en: 'Edit request', ar: 'تعديل الطلب' },
      does: {
        en: 'The same form as a new request, for drafts only; submitted requests are locked.',
        ar: 'نموذج الطلب الجديد نفسه، للمسودات فقط؛ الطلبات المرسلة مقفلة.',
      },
      value: {
        en: 'Nobody can quietly change a request after it went for approval.',
        ar: 'لا يمكن لأحد تغيير طلب بعد إرساله للاعتماد.',
      },
      terms: ['status'],
    },
  ],
  glossary: [
    {
      id: 'request',
      term: { en: 'Request', ar: 'طلب' },
      meaning: {
        en: 'A purchase someone needs approved before money is spent.',
        ar: 'عملية شراء تحتاج إلى اعتماد قبل صرف المال.',
      },
      example: {
        en: 'Office equipment, 1,250.00',
        ar: 'معدات مكتبية، 1,250.00',
      },
    },
    {
      id: 'reference',
      term: { en: 'Reference', ar: 'الرقم المرجعي' },
      meaning: {
        en: 'The number people quote in emails and on paper.',
        ar: 'الرقم الذي يُذكر في المراسلات وعلى الورق.',
      },
      example: { en: 'REQ-1240', ar: 'REQ-1240' },
    },
    {
      id: 'status',
      term: { en: 'Status', ar: 'الحالة' },
      meaning: {
        en: 'Where a request is: draft, pending approval, or approved.',
        ar: 'مرحلة الطلب: مسودة، أو قيد المراجعة، أو معتمد.',
      },
      example: { en: 'Pending', ar: 'قيد المراجعة' },
    },
    {
      id: 'approval',
      term: { en: 'Approval', ar: 'الاعتماد' },
      meaning: {
        en: 'A manager’s final yes; after it the request cannot be edited.',
        ar: 'موافقة المدير النهائية؛ لا يمكن تعديل الطلب بعدها.',
      },
      example: {
        en: 'Approved by the workspace manager',
        ar: 'اعتمده مدير مساحة العمل',
      },
    },
    {
      id: 'spending-limit',
      term: { en: 'Spending limit', ar: 'حد الصرف' },
      meaning: {
        en: 'The largest amount one request may ask for in a workspace.',
        ar: 'أكبر مبلغ يمكن أن يطلبه طلب واحد في مساحة العمل.',
      },
      example: { en: '5,000.00 in North', ar: '5,000.00 في الشمال' },
    },
  ],
  cycles: [
    {
      id: 'requests.approval',
      title: { en: 'Request to approval', ar: 'من الطلب للاعتماد' },
      summary: {
        en: 'An employee raises a purchase request, a manager approves it, and it shows up in the reports.',
        ar: 'يقدّم موظف طلب شراء، ويعتمده المدير، فيظهر في التقارير.',
      },
      steps: [
        {
          id: 'list',
          persona: 'editor',
          route: '/requests',
          target: 'requests.results',
          caption: {
            en: 'An employee opens the requests list.',
            ar: 'يفتح الموظف قائمة الطلبات.',
          },
          why: {
            en: 'Everyone sees what is waiting and on whom.',
            ar: 'يرى الجميع ما ينتظر ولدى من.',
          },
          say: {
            en: 'Today requests live in email threads. Here they live in one list.',
            ar: 'اليوم تضيع الطلبات في البريد. هنا كلها في قائمة واحدة.',
          },
        },
        {
          id: 'new',
          target: 'requests.new',
          action: { type: 'click' },
          until: { route: '/requests/new' },
          caption: {
            en: 'They start a new request.',
            ar: 'يبدأ طلبًا جديدًا.',
          },
        },
        {
          id: 'title',
          target: 'requests.title',
          action: {
            type: 'fill',
            value: {
              en: 'Design software for new analysts',
              ar: 'برامج تصميم للمحللين الجدد',
            },
          },
          caption: {
            en: 'They name what they need.',
            ar: 'يكتب ما يحتاج إليه.',
          },
        },
        {
          id: 'category',
          target: 'requests.category',
          action: {
            type: 'choose',
            option: { en: 'Software', ar: 'برمجيات' },
          },
          caption: {
            en: 'They pick the category, so reports group it correctly.',
            ar: 'يختار الفئة لتُجمع في التقارير بشكل صحيح.',
          },
        },
        {
          id: 'amount',
          target: 'requests.amount',
          action: { type: 'fill', value: '4800' },
          caption: {
            en: 'They enter the amount. The form shows the spending limit.',
            ar: 'يُدخل المبلغ، ويعرض النموذج حد الصرف.',
          },
          why: {
            en: 'Requests over the limit are stopped before they reach a manager.',
            ar: 'الطلبات التي تتجاوز الحد تتوقف قبل أن تصل إلى المدير.',
          },
        },
        {
          id: 'save',
          target: 'requests.save',
          action: { type: 'click' },
          until: { route: '/requests/$requestId' },
          caption: { en: 'They save a draft.', ar: 'يحفظ مسودة.' },
        },
        {
          id: 'submit',
          target: 'requests.next-action',
          action: { type: 'click' },
          until: {
            guide: 'requests.status',
            text: { en: 'Pending', ar: 'قيد المراجعة' },
          },
          caption: {
            en: 'They submit it for approval.',
            ar: 'يرسله للمراجعة.',
          },
          say: {
            en: 'From here the employee cannot change it anymore.',
            ar: 'من هنا لم يعد الموظف قادرًا على تعديله.',
          },
        },
        {
          id: 'review',
          persona: 'manager',
          target: 'requests.summary',
          caption: {
            en: 'Now a manager opens the same request: pending, with its amount.',
            ar: 'الآن يفتح المدير الطلب نفسه: قيد المراجعة ومعه المبلغ.',
          },
          why: {
            en: 'The decision happens on one screen with everything needed.',
            ar: 'يُتخذ القرار من شاشة واحدة فيها كل ما يلزم.',
          },
          say: {
            en: 'Same screen, different role: the manager sees Approve, the employee did not.',
            ar: 'الشاشة نفسها بدور مختلف: المدير يرى «اعتماد» والموظف لم يكن يراه.',
          },
        },
        {
          id: 'approve',
          target: 'requests.next-action',
          action: { type: 'click' },
          caption: { en: 'The manager approves.', ar: 'يعتمد المدير الطلب.' },
        },
        {
          id: 'confirm',
          target: 'confirm-action.confirm',
          action: { type: 'click' },
          until: {
            guide: 'requests.status',
            text: { en: 'Approved', ar: 'معتمد' },
          },
          caption: {
            en: 'The system asks for confirmation, because approval is final.',
            ar: 'يطلب النظام تأكيدًا لأن الاعتماد نهائي.',
          },
        },
        {
          id: 'reports',
          route: '/reports',
          target: 'reports.kpis',
          caption: {
            en: 'Finance sees the approved spend in the reports right away.',
            ar: 'ترى الإدارة المالية المصروف المعتمد في التقارير فورًا.',
          },
          why: {
            en: 'No monthly spreadsheet to collect by hand.',
            ar: 'دون جدول شهري يُجمع يدويًا.',
          },
        },
      ],
    },
  ],
})
