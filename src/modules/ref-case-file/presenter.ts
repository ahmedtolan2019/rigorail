import { definePresenter } from '@/shared/presenter/model'

// Presenter notes for the customer files reference. See docs/presenter.md.
export default definePresenter({
  module: 'ref-case-file',
  screens: [
    {
      route: '/ref/case-files',
      tier: 'hero',
      title: { en: 'Customer files', ar: 'ملفات العملاء' },
      does: {
        en: 'Every customer of the service company in one list: their area, equipment, plan, last visit and when someone must go back.',
        ar: 'كل عملاء شركة الصيانة في قائمة واحدة: الحي والأجهزة والباقة وآخر زيارة وموعد العودة.',
      },
      value: {
        en: 'The office starts the day from the follow-ups that are due, instead of a notebook of callbacks.',
        ar: 'يبدأ المكتب يومه من المتابعات المستحقة بدل دفتر المكالمات.',
      },
      show: [
        {
          en: 'The follow-up figures at the top: due this week and overdue',
          ar: 'أرقام المتابعات في الأعلى: المستحقة هذا الأسبوع والمتأخرة',
        },
        {
          en: 'Search by name, file number, phone or area',
          ar: 'البحث بالاسم أو رقم الملف أو الجوال أو الحي',
        },
        {
          en: 'On a phone each file is a card, like a contacts app',
          ar: 'على الجوال كل ملف بطاقة، مثل تطبيق جهات الاتصال',
        },
      ],
      wow: {
        en: 'Filter by follow-up "Overdue": the list becomes today\u2019s call sheet, and the link can be shared.',
        ar: 'صفِّ حسب المتابعة «متأخرة»: تتحول القائمة إلى قائمة اتصالات اليوم، ويمكن مشاركة رابطها.',
      },
      terms: ['case-file', 'follow-up', 'plan'],
      questions: [
        {
          q: {
            en: 'Can we search by the customer’s phone number?',
            ar: 'هل يمكن البحث برقم جوال العميل؟',
          },
          a: {
            en: 'Yes. Type at least three digits and the matching files appear.',
            ar: 'نعم. اكتب ثلاثة أرقام على الأقل وتظهر الملفات المطابقة.',
          },
        },
      ],
      bets: [
        {
          claim: {
            en: 'A follow-up counts as due when it falls within the next seven days.',
            ar: 'تُعد المتابعة مستحقة إذا كانت خلال الأيام السبعة القادمة.',
          },
          status: 'unconfirmed',
        },
      ],
    },
    {
      route: '/ref/case-files/$fileId',
      tier: 'hero',
      title: { en: 'Customer file', ar: 'ملف العميل' },
      does: {
        en: 'One customer’s folder: a cover that stays in view, and sections for visits, equipment, files and notes, with the file’s history.',
        ar: 'ملف عميل واحد: غلاف يبقى ظاهرًا، وأقسام للزيارات والأجهزة والمستندات والملاحظات، مع سجل الملف.',
      },
      value: {
        en: 'Whoever picks up the phone knows the customer’s units, warranty and last visit in one glance.',
        ar: 'من يرد على الهاتف يعرف أجهزة العميل وضمانها وآخر زيارة بنظرة واحدة.',
      },
      show: [
        {
          en: 'The cover: next follow-up, plan and the notes before visiting',
          ar: 'الغلاف: المتابعة القادمة والباقة وملاحظات ما قبل الزيارة',
        },
        {
          en: 'Open a visit to see findings, parts and who paid what',
          ar: 'افتح زيارة لترى الملاحظات والقطع ومن دفع ماذا',
        },
        {
          en: 'Equipment shows which units are still under warranty',
          ar: 'قسم الأجهزة يوضح ما زال منها تحت الضمان',
        },
      ],
      wow: {
        en: 'Switch sections on a phone: the cover stays on top, like a real folder.',
        ar: 'بدّل الأقسام على الجوال: يبقى الغلاف في الأعلى مثل ملف حقيقي.',
      },
      terms: ['case-file', 'visit', 'warranty', 'follow-up'],
      questions: [
        {
          q: {
            en: 'Can a technician see a closed file?',
            ar: 'هل يرى الفني الملف المغلق؟',
          },
          a: {
            en: 'Yes, as history. A closed file takes no new visits, notes or files.',
            ar: 'نعم، كسجل فقط. الملف المغلق لا يقبل زيارات أو ملاحظات أو مستندات جديدة.',
          },
        },
      ],
      bets: [
        {
          claim: {
            en: 'The Plus plan pays half of the labor and Premium pays all of it.',
            ar: 'باقة بلس تغطي نصف أجرة العمل وبريميوم تغطيها كاملة.',
          },
          status: 'unconfirmed',
        },
      ],
    },
    {
      route: '/ref/case-files/$fileId/visits/new',
      tier: 'hero',
      title: { en: 'Record a visit', ar: 'تسجيل زيارة' },
      does: {
        en: 'A five-step wizard: reason and unit, findings, work and parts, outcome and follow-up, then a review before saving.',
        ar: 'معالج من خمس خطوات: السبب والجهاز، الملاحظات، العمل والقطع، النتيجة والمتابعة، ثم مراجعة قبل الحفظ.',
      },
      value: {
        en: 'Every visit is written the same way, and the price the customer pays is worked out, not guessed.',
        ar: 'كل زيارة تُسجل بالطريقة نفسها، ويُحسب ما يدفعه العميل بدل تقديره.',
      },
      show: [
        {
          en: 'Parts under warranty and the plan’s labor share come off the total',
          ar: 'القطع تحت الضمان وحصة الباقة من أجرة العمل تُخصم من الإجمالي',
        },
        {
          en: 'The follow-up date is proposed from the outcome',
          ar: 'موعد المتابعة يُقترح حسب النتيجة',
        },
        {
          en: 'Edit any step from the review; leaving asks first',
          ar: 'عدّل أي خطوة من المراجعة؛ والمغادرة تطلب تأكيدًا',
        },
      ],
      wow: {
        en: 'Save, and the file’s status, next follow-up and history change at once.',
        ar: 'احفظ، فتتغير حالة الملف وموعد المتابعة وسجله في الحال.',
      },
      terms: ['visit', 'warranty', 'follow-up', 'plan'],
      questions: [
        {
          q: {
            en: 'What if two people record a visit on the same file at once?',
            ar: 'ماذا لو سجّل شخصان زيارة على الملف نفسه في الوقت نفسه؟',
          },
          a: {
            en: 'The second save is told the file changed and can load the latest version without losing the visit.',
            ar: 'يُبلَّغ الحفظ الثاني بأن الملف تغيّر، ويمكنه تحميل أحدث نسخة دون فقدان الزيارة.',
          },
        },
      ],
      bets: [
        {
          claim: {
            en: 'A repair or warranty claim must record at least one finding.',
            ar: 'الإصلاح أو مطالبة الضمان يجب أن يسجل ملاحظة واحدة على الأقل.',
          },
          status: 'unconfirmed',
        },
      ],
    },
  ],
  glossary: [
    {
      id: 'case-file',
      term: { en: 'Customer file', ar: 'ملف العميل' },
      meaning: {
        en: 'The folder of one customer: equipment, visits, notes and documents.',
        ar: 'ملف عميل واحد: الأجهزة والزيارات والملاحظات والمستندات.',
      },
      example: { en: 'CF-1001, Hana Mansour', ar: 'CF-1001، Hana Mansour' },
    },
    {
      id: 'visit',
      term: { en: 'Visit', ar: 'زيارة' },
      meaning: {
        en: 'A technician’s trip to the customer, with what was found, done and charged.',
        ar: 'حضور الفني إلى العميل، مع ما وجده وما أنجزه وما دُفع.',
      },
      example: {
        en: 'VS-20418, repair, resolved',
        ar: 'VS-20418، إصلاح، تم الحل',
      },
    },
    {
      id: 'follow-up',
      term: { en: 'Follow-up', ar: 'المتابعة' },
      meaning: {
        en: 'A promised return visit, for example to check a repair or fit ordered parts.',
        ar: 'زيارة عودة موعودة، مثل التأكد من إصلاح أو تركيب قطع مطلوبة.',
      },
      example: { en: 'Due this week', ar: 'هذا الأسبوع' },
    },
    {
      id: 'warranty',
      term: { en: 'Warranty', ar: 'الضمان' },
      meaning: {
        en: 'While a unit is under warranty, its parts cost the customer nothing.',
        ar: 'ما دام الجهاز تحت الضمان، فالقطع مجانية للعميل.',
      },
      example: { en: 'Until 14 Mar 2028', ar: 'حتى 14 مارس 2028' },
    },
    {
      id: 'plan',
      term: { en: 'Maintenance plan', ar: 'باقة الصيانة' },
      meaning: {
        en: 'A yearly subscription that pays part or all of the labor.',
        ar: 'اشتراك سنوي يغطي جزءًا من أجرة العمل أو كلها.',
      },
      example: { en: 'Plus: half of labor', ar: 'بلس: نصف أجرة العمل' },
    },
  ],
  cycles: [
    {
      id: 'ref-case-file.visit',
      title: {
        en: 'From the call to the visit record',
        ar: 'من الاتصال إلى سجل الزيارة',
      },
      summary: {
        en: 'The office finds a customer’s file, a technician records the visit step by step, and the file updates itself.',
        ar: 'يجد المكتب ملف العميل، ويسجل الفني الزيارة خطوة بخطوة، فيتحدث الملف تلقائيًا.',
      },
      steps: [
        {
          id: 'list',
          persona: 'manager',
          route: '/ref/case-files',
          target: 'ref-case-file.stats',
          caption: {
            en: 'The day starts from the customer files and the follow-ups that are due.',
            ar: 'يبدأ اليوم من ملفات العملاء والمتابعات المستحقة.',
          },
          why: {
            en: 'Nobody keeps callbacks in a notebook anymore.',
            ar: 'لم يعد أحد يحتفظ بالمكالمات في دفتر.',
          },
        },
        {
          id: 'search',
          target: 'ref-case-file.search',
          action: { type: 'fill', value: 'CF-1001' },
          until: { guide: 'ref-case-file.open', text: 'CF-1001' },
          caption: {
            en: 'A customer calls; the office types the file number.',
            ar: 'يتصل عميل؛ فيكتب المكتب رقم الملف.',
          },
        },
        {
          id: 'open',
          target: { guide: 'ref-case-file.open', text: 'CF-1001' },
          action: { type: 'click' },
          until: { route: '/ref/case-files/$fileId' },
          caption: { en: 'They open the file.', ar: 'يفتح الملف.' },
        },
        {
          id: 'cover',
          target: 'ref-case-file.cover',
          caption: {
            en: 'The cover answers the first questions: units, plan, next follow-up, and to call before arriving.',
            ar: 'الغلاف يجيب عن الأسئلة الأولى: الأجهزة والباقة والمتابعة القادمة، والاتصال قبل الوصول.',
          },
          say: {
            en: 'This cover stays in view whichever section you open.',
            ar: 'هذا الغلاف يبقى ظاهرًا مهما كان القسم المفتوح.',
          },
        },
        {
          id: 'record',
          target: 'ref-case-file.record-visit',
          action: { type: 'click' },
          until: { route: '/ref/case-files/$fileId/visits/new' },
          caption: {
            en: 'After the visit, the technician records it.',
            ar: 'بعد الزيارة يسجلها الفني.',
          },
        },
        {
          id: 'reason',
          target: {
            guide: 'ref-case-file.reason',
            text: { en: 'Repair', ar: 'إصلاح' },
          },
          action: { type: 'click' },
          caption: { en: 'It was a repair…', ar: 'كانت زيارة إصلاح…' },
        },
        {
          id: 'unit',
          target: {
            guide: 'ref-case-file.unit',
            text: { en: 'Air conditioner', ar: 'مكيف' },
          },
          action: { type: 'click' },
          caption: {
            en: '…on the air conditioner, which is still under warranty.',
            ar: '…على المكيف، وما زال تحت الضمان.',
          },
        },
        {
          id: 'technician',
          target: 'ref-case-file.technician',
          action: { type: 'choose', option: 'Karim Saleh' },
          caption: { en: 'Who went.', ar: 'من قام بالزيارة.' },
        },
        {
          id: 'to-findings',
          target: 'ref-case-file.next',
          action: { type: 'click' },
          until: 'ref-case-file.finding',
          caption: { en: 'Next: what they found.', ar: 'التالي: ما وجده.' },
        },
        {
          id: 'finding',
          target: {
            guide: 'ref-case-file.finding',
            text: { en: 'Not cooling', ar: 'لا يبرد' },
          },
          action: { type: 'click' },
          caption: {
            en: 'A checklist instead of free text, so reports can count problems.',
            ar: 'قائمة اختيارات بدل النص الحر، حتى تحصي التقارير الأعطال.',
          },
        },
        {
          id: 'to-work',
          target: 'ref-case-file.next',
          action: { type: 'click' },
          until: 'ref-case-file.work',
          caption: { en: 'Next: the work.', ar: 'التالي: العمل المنجز.' },
        },
        {
          id: 'work',
          target: 'ref-case-file.work',
          action: {
            type: 'fill',
            value: {
              en: 'Replaced the run capacitor and tested two cooling cycles.',
              ar: 'تم تغيير مكثف التشغيل واختبار دورتي تبريد.',
            },
          },
          caption: { en: 'What was done.', ar: 'ما تم إنجازه.' },
        },
        {
          id: 'part',
          target: 'ref-case-file.add-part',
          action: {
            type: 'choose',
            option: { en: 'Run capacitor', ar: 'مكثف تشغيل' },
          },
          caption: {
            en: 'The part comes from the price list.',
            ar: 'القطعة تأتي من قائمة الأسعار.',
          },
        },
        {
          id: 'labor',
          target: 'ref-case-file.labor',
          action: { type: 'fill', value: '250' },
          until: 'ref-case-file.totals',
          caption: {
            en: 'Labor; the totals show what the warranty and the plan cover.',
            ar: 'أجرة العمل؛ والإجمالي يوضح ما يغطيه الضمان والباقة.',
          },
          why: {
            en: 'The customer pays a worked-out price, never a guess.',
            ar: 'يدفع العميل مبلغًا محسوبًا، لا تقديرًا.',
          },
        },
        {
          id: 'to-outcome',
          target: 'ref-case-file.next',
          action: { type: 'click' },
          until: 'ref-case-file.outcome',
          caption: { en: 'Next: the outcome.', ar: 'التالي: النتيجة.' },
        },
        {
          id: 'outcome',
          target: {
            guide: 'ref-case-file.outcome',
            text: { en: 'Needs follow-up', ar: 'تحتاج متابعة' },
          },
          action: { type: 'click' },
          until: 'ref-case-file.follow-up',
          caption: {
            en: 'It needs a check in two weeks; the date is proposed.',
            ar: 'تحتاج متابعة بعد أسبوعين؛ والموعد مقترح.',
          },
        },
        {
          id: 'to-review',
          target: 'ref-case-file.next',
          action: { type: 'click' },
          until: 'ref-case-file.review',
          caption: { en: 'Next: the review.', ar: 'التالي: المراجعة.' },
        },
        {
          id: 'review',
          target: 'ref-case-file.review',
          caption: {
            en: 'Everything on one page, with Edit beside each step.',
            ar: 'كل شيء في صفحة واحدة، وبجانب كل خطوة زر تعديل.',
          },
        },
        {
          id: 'save',
          target: 'ref-case-file.save-visit',
          action: { type: 'click' },
          until: { route: '/ref/case-files/$fileId' },
          caption: { en: 'They save the visit.', ar: 'يحفظ الزيارة.' },
        },
        {
          id: 'updated',
          target: 'ref-case-file.history',
          until: {
            guide: 'ref-case-file.status',
            text: { en: 'Follow-up', ar: 'متابعة' },
          },
          caption: {
            en: 'The file now says Follow-up, shows the new date and the visit tops the history.',
            ar: 'أصبح الملف «متابعة»، ويظهر الموعد الجديد، والزيارة في أعلى السجل.',
          },
          say: {
            en: 'Tomorrow this customer appears in the follow-ups at the top of the list.',
            ar: 'غدًا يظهر هذا العميل في المتابعات أعلى القائمة.',
          },
        },
      ],
    },
  ],
})
