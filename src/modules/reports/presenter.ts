import { definePresenter } from '@/shared/presenter/model'

// Presenter notes for the spend reports. See docs/presenter.md.
export default definePresenter({
  module: 'reports',
  screens: [
    {
      route: '/reports',
      tier: 'hero',
      title: { en: 'Spend reports', ar: 'تقارير الصرف' },
      does: {
        en: 'Totals, trends and breakdowns of requested and approved spend for any period, compared with the period before.',
        ar: 'إجماليات واتجاهات وتفصيلات للصرف المطلوب والمعتمد لأي فترة، مع مقارنتها بالفترة السابقة.',
      },
      value: {
        en: 'Management sees where money goes without waiting for a monthly spreadsheet.',
        ar: 'ترى الإدارة أين يذهب المال دون انتظار جدول شهري.',
      },
      show: [
        {
          en: 'Change the period and turn on the comparison',
          ar: 'غيّر الفترة وفعّل المقارنة',
        },
        {
          en: 'Click a category bar to open those requests',
          ar: 'اضغط على شريط فئة لفتح طلباتها',
        },
        { en: 'Export the report to Excel', ar: 'صدّر التقرير إلى Excel' },
      ],
      wow: {
        en: 'Every chart drills down to the exact requests behind the number.',
        ar: 'كل رسم بياني يقود إلى الطلبات التي يتكون منها الرقم بالضبط.',
      },
      terms: ['approved-spend', 'period-comparison'],
      questions: [
        {
          q: {
            en: 'Are these numbers live?',
            ar: 'هل هذه الأرقام محدثة لحظيًا؟',
          },
          a: {
            en: 'Yes. They are calculated from the requests themselves, so an approval shows up immediately.',
            ar: 'نعم. تُحسب من الطلبات نفسها، فيظهر أي اعتماد فورًا.',
          },
        },
      ],
      bets: [
        {
          claim: {
            en: 'Management reviews spend by category and by requester every month.',
            ar: 'تراجع الإدارة الصرف حسب الفئة وحسب مقدّم الطلب كل شهر.',
          },
          status: 'unconfirmed',
        },
      ],
    },
  ],
  glossary: [
    {
      id: 'approved-spend',
      term: { en: 'Approved spend', ar: 'الصرف المعتمد' },
      meaning: {
        en: 'The total of requests a manager has approved in the period.',
        ar: 'إجمالي الطلبات التي اعتمدها مدير خلال الفترة.',
      },
      example: { en: '42,300.00 this quarter', ar: '42,300.00 هذا الربع' },
    },
    {
      id: 'period-comparison',
      term: { en: 'Period comparison', ar: 'مقارنة الفترات' },
      meaning: {
        en: 'The same numbers for the period just before, of equal length.',
        ar: 'الأرقام نفسها للفترة السابقة مباشرة وبنفس الطول.',
      },
      example: {
        en: 'Last 30 days against the 30 days before',
        ar: 'آخر 30 يومًا مقابل الثلاثين يومًا التي قبلها',
      },
    },
  ],
})
