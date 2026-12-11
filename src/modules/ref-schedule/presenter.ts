import { definePresenter } from '@/shared/presenter/model'

// Presenter notes for the schedule reference. See docs/presenter.md.
export default definePresenter({
  module: 'ref-schedule',
  screens: [
    {
      route: '/ref/schedule',
      tier: 'hero',
      title: { en: 'Bookings month', ar: 'شهر الحجوزات' },
      does: {
        en: 'A month of bookings as a heat map: each day shows how much bay time is taken. Picking a day lists its bookings beside the calendar, or below it on a phone.',
        ar: 'شهر الحجوزات كخريطة حرارية: يُظهر كل يوم مقدار وقت المنصات المحجوز. اختيار يوم يعرض حجوزاته بجانب التقويم، أو أسفله على الهاتف.',
      },
      value: {
        en: 'The front desk sees at a glance which days still have room, before the customer finishes the question.',
        ar: 'يرى موظف الاستقبال فورًا أي الأيام فيها متسع، قبل أن يُنهي العميل سؤاله.',
      },
      show: [
        { en: 'Darker days are fuller', ar: 'الأيام الأغمق أكثر امتلاءً' },
        {
          en: 'Pick a day: its agenda appears without leaving the month',
          ar: 'اختر يومًا: يظهر جدوله دون مغادرة الشهر',
        },
        { en: 'Friday has shorter hours', ar: 'ساعات الجمعة أقصر' },
      ],
      wow: {
        en: 'Fullness is measured in bay minutes, not booking counts, so one long detailing job counts as much as six quick washes.',
        ar: 'يُقاس الامتلاء بدقائق المنصات لا بعدد الحجوزات، فجلسة تلميع طويلة تعادل ست غسلات سريعة.',
      },
      terms: ['bay', 'slot'],
      questions: [
        {
          q: {
            en: 'Can customers book online themselves?',
            ar: 'هل يستطيع العملاء الحجز بأنفسهم عبر الإنترنت؟',
          },
          a: {
            en: 'The same rules and endpoints can back a customer page later; this screen is the staff view.',
            ar: 'يمكن أن تخدم القواعد والواجهات نفسها صفحة للعملاء لاحقًا؛ هذه الشاشة للموظفين.',
          },
        },
      ],
      bets: [
        {
          claim: {
            en: 'The center opens Saturday to Thursday 08:00-20:00 and Friday 14:00-22:00.',
            ar: 'يعمل المركز من السبت إلى الخميس 08:00-20:00 والجمعة 14:00-22:00.',
          },
          status: 'unconfirmed',
        },
      ],
    },
    {
      route: '/ref/schedule/day/$day',
      tier: 'hero',
      title: { en: 'Day by bay', ar: 'اليوم حسب المنصة' },
      does: {
        en: 'One day laid out by bay and half hour. Free time is one tap from a booking; on a phone each bay is a list of bookings and free gaps.',
        ar: 'يوم واحد موزع حسب المنصة ونصف الساعة. الوقت المتاح على بعد لمسة من الحجز؛ وعلى الهاتف كل منصة قائمة بالحجوزات والفجوات المتاحة.',
      },
      value: {
        en: 'No double bookings and no service that runs past closing: the screen only offers what fits.',
        ar: 'لا حجز مزدوج ولا خدمة تتجاوز وقت الإغلاق: الشاشة لا تعرض إلا ما يناسب.',
      },
      show: [
        { en: 'The red line is now', ar: 'الخط الأحمر هو الآن' },
        {
          en: 'Tap a free half hour to book',
          ar: 'المس نصف ساعة متاحة للحجز',
        },
        {
          en: 'Each bay lists only the services it is equipped for',
          ar: 'كل منصة تعرض الخدمات المجهزة لها فقط',
        },
      ],
      wow: {
        en: 'Change the service in the booking sheet and the conflict check reruns instantly, before anything is sent.',
        ar: 'غيّر الخدمة في نافذة الحجز فيُعاد فحص التعارض فورًا قبل إرسال أي شيء.',
      },
      terms: ['bay', 'slot', 'conflict'],
      questions: [
        {
          q: {
            en: 'What if two people book the same slot at once?',
            ar: 'ماذا لو حجز شخصان الموعد نفسه في اللحظة نفسها؟',
          },
          a: {
            en: 'The server checks again on save. The second person is told the slot was just taken and sees the fresh day.',
            ar: 'يعيد الخادم الفحص عند الحفظ، ويُبلَّغ الثاني بأن الموعد حُجز للتو ويرى اليوم محدثًا.',
          },
        },
      ],
    },
    {
      route: '/ref/schedule/board',
      tier: 'hero',
      title: { en: 'Arrival board', ar: 'لوحة الوصول' },
      does: {
        en: 'Today’s cars in five lanes, from booked to collected. One tap moves a car to the next lane; late arrivals are flagged.',
        ar: 'سيارات اليوم في خمس مراحل، من الحجز حتى التسليم. لمسة واحدة تنقل السيارة إلى المرحلة التالية، والمتأخرة مميزة.',
      },
      value: {
        en: 'Everyone on the floor knows which car is next, which is late and which is waiting for its owner.',
        ar: 'يعرف كل من في المركز أي سيارة التالية، وأيها متأخرة، وأيها تنتظر صاحبها.',
      },
      show: [
        { en: 'The figures on top', ar: 'الأرقام في الأعلى' },
        { en: 'A late car in red', ar: 'سيارة متأخرة باللون الأحمر' },
        {
          en: 'On a phone, one lane at a time',
          ar: 'على الهاتف، مرحلة واحدة في كل مرة',
        },
      ],
      wow: {
        en: 'The card moves the moment you tap; if the network fails it slides back and says so.',
        ar: 'تتحرك البطاقة لحظة اللمس، وإن فشل الاتصال تعود إلى مكانها مع تنبيه.',
      },
      terms: ['late', 'lane'],
      questions: [
        {
          q: {
            en: 'Can the customer get a message when the car is ready?',
            ar: 'هل يمكن إرسال رسالة للعميل عند جاهزية السيارة؟',
          },
          a: {
            en: 'Yes: marking a car ready is one event the backend can turn into an SMS or WhatsApp message.',
            ar: 'نعم: تحديد السيارة كجاهزة حدث واحد يمكن للخادم تحويله إلى رسالة نصية أو واتساب.',
          },
        },
      ],
      bets: [
        {
          claim: {
            en: 'A car counts as late 15 minutes after its booked time.',
            ar: 'تُعد السيارة متأخرة بعد 15 دقيقة من موعدها.',
          },
          status: 'unconfirmed',
        },
      ],
    },
    {
      route: '/ref/schedule/bookings/$bookingId',
      tier: 'hero',
      title: { en: 'Booking', ar: 'الحجز' },
      does: {
        en: 'One booking: its progress, details and full history, with reschedule and cancel while the car has not arrived.',
        ar: 'حجز واحد: تقدمه وتفاصيله وسجله الكامل، مع إعادة الجدولة والإلغاء ما دامت السيارة لم تصل.',
      },
      value: {
        en: 'When a customer calls to move their visit, the earliest free slots that fit are one tap away.',
        ar: 'عندما يتصل العميل لتغيير موعده، تكون أقرب المواعيد المناسبة على بعد لمسة.',
      },
      show: [
        { en: 'Reschedule suggests slots', ar: 'إعادة الجدولة تقترح مواعيد' },
        {
          en: 'History keeps where it moved from',
          ar: 'السجل يحفظ الموعد السابق',
        },
      ],
      terms: ['reference'],
      questions: [
        {
          q: {
            en: 'Can a booking be moved after the car arrives?',
            ar: 'هل يمكن نقل الحجز بعد وصول السيارة؟',
          },
          a: {
            en: 'No. Once the car is here the board drives it; that keeps the bays honest.',
            ar: 'لا. بعد وصول السيارة تتولاها اللوحة، وهذا يحافظ على دقة المنصات.',
          },
        },
      ],
    },
  ],
  glossary: [
    {
      id: 'bay',
      term: { en: 'Bay', ar: 'المنصة' },
      meaning: {
        en: 'A place where one car is served at a time, equipped for certain services.',
        ar: 'مكان تُخدم فيه سيارة واحدة في كل مرة، مجهز لخدمات معينة.',
      },
      example: {
        en: 'Detailing studio: polish, full detailing, interior clean.',
        ar: 'استوديو التلميع: تلميع، عناية تفصيلية، تنظيف داخلي.',
      },
    },
    {
      id: 'slot',
      term: { en: 'Slot', ar: 'الموعد' },
      meaning: {
        en: 'A start time on the half-hour grid of a bay.',
        ar: 'وقت بدء على شبكة نصف الساعة لمنصة ما.',
      },
      example: {
        en: 'Wash bay 2 at 10:30.',
        ar: 'منصة الغسيل 2 الساعة 10:30.',
      },
    },
    {
      id: 'conflict',
      term: { en: 'Conflict', ar: 'التعارض' },
      meaning: {
        en: 'Two bookings that would share a bay for at least a minute.',
        ar: 'حجزان يشغلان المنصة نفسها ولو لدقيقة واحدة.',
      },
      example: {
        en: 'A 60-minute wash at 10:00 blocks a 10:30 booking in the same bay.',
        ar: 'غسيل مدته 60 دقيقة الساعة 10:00 يمنع حجز 10:30 في المنصة نفسها.',
      },
    },
    {
      id: 'late',
      term: { en: 'Late', ar: 'متأخر' },
      meaning: {
        en: 'Booked and still not here after the grace period.',
        ar: 'محجوز ولم يصل بعد انقضاء مهلة السماح.',
      },
      example: {
        en: 'Booked for 09:00, not arrived at 09:20.',
        ar: 'محجوز الساعة 09:00 ولم يصل حتى 09:20.',
      },
    },
    {
      id: 'lane',
      term: { en: 'Lane', ar: 'المرحلة' },
      meaning: {
        en: 'A column of the arrival board: booked, arrived, in service, ready, collected.',
        ar: 'عمود في لوحة الوصول: محجوز، وصلت، قيد الخدمة، جاهزة، تم التسليم.',
      },
      example: {
        en: 'A car moves to Ready when the wash is done.',
        ar: 'تنتقل السيارة إلى «جاهزة» عند انتهاء الغسيل.',
      },
    },
    {
      id: 'reference',
      term: { en: 'Booking reference', ar: 'مرجع الحجز' },
      meaning: {
        en: 'The number staff and customers quote for a booking.',
        ar: 'الرقم الذي يذكره الموظفون والعملاء للحجز.',
      },
      example: { en: 'BK-3412', ar: 'BK-3412' },
    },
  ],
  cycles: [
    {
      id: 'ref-schedule.visit',
      title: { en: 'Booking to keys', ar: 'من الحجز إلى المفاتيح' },
      summary: {
        en: 'The front desk books tomorrow, moves the booking when the customer calls, then today’s cars go through the board from arrival to handover.',
        ar: 'يحجز الاستقبال موعدًا للغد، وينقله عند اتصال العميل، ثم تمر سيارات اليوم على اللوحة من الوصول حتى التسليم.',
      },
      steps: [
        {
          id: 'month',
          persona: 'editor',
          route: '/ref/schedule',
          target: 'ref-schedule.month',
          caption: {
            en: 'The front desk opens the bookings month.',
            ar: 'يفتح الاستقبال شهر الحجوزات.',
          },
          why: {
            en: 'Busy and quiet days stand out before anyone asks.',
            ar: 'الأيام المزدحمة والهادئة واضحة قبل أن يسأل أحد.',
          },
          say: {
            en: 'Today this lives in a paper diary at the desk.',
            ar: 'اليوم هذا في دفتر ورقي على مكتب الاستقبال.',
          },
        },
        {
          id: 'tomorrow',
          target: 'ref-schedule.tomorrow',
          action: { type: 'click' },
          until: 'ref-schedule.tomorrow-picked',
          caption: {
            en: 'A customer asks for tomorrow; the desk picks it.',
            ar: 'يطلب عميل موعدًا غدًا، فيختاره الاستقبال.',
          },
        },
        {
          id: 'open-day',
          target: 'ref-schedule.open-day',
          action: { type: 'click' },
          until: { route: '/ref/schedule/day/$day' },
          caption: {
            en: 'They open the day, laid out by bay.',
            ar: 'يفتح اليوم موزعًا حسب المنصة.',
          },
        },
        {
          id: 'slot',
          target: 'ref-schedule.free-slot',
          action: { type: 'click' },
          until: 'ref-schedule.customer',
          caption: {
            en: 'They tap the earliest free slot.',
            ar: 'يلمس أقرب موعد متاح.',
          },
          why: {
            en: 'Only slots that fit are offered, so there are no double bookings.',
            ar: 'لا تُعرض إلا المواعيد المناسبة، فلا حجز مزدوج.',
          },
        },
        {
          id: 'customer',
          target: 'ref-schedule.customer',
          action: {
            type: 'fill',
            value: { en: 'Karim Adel', ar: 'كريم عادل' },
          },
          caption: { en: 'They enter the customer.', ar: 'يُدخل اسم العميل.' },
        },
        {
          id: 'plate',
          target: 'ref-schedule.plate',
          action: { type: 'fill', value: 'KAR 2024' },
          caption: {
            en: 'And the plate, so the board can find the car.',
            ar: 'ورقم اللوحة لتجد اللوحة السيارة.',
          },
        },
        {
          id: 'save',
          target: 'ref-schedule.save-booking',
          action: { type: 'click' },
          until: {
            guide: 'ref-schedule.booking',
            text: { en: 'Karim Adel', ar: 'كريم عادل' },
          },
          caption: {
            en: 'The booking lands in the bay.',
            ar: 'يظهر الحجز في المنصة.',
          },
        },
        {
          id: 'open-booking',
          target: {
            guide: 'ref-schedule.booking',
            text: { en: 'Karim Adel', ar: 'كريم عادل' },
          },
          action: { type: 'click' },
          until: { route: '/ref/schedule/bookings/$bookingId' },
          caption: {
            en: 'The customer calls back to move it.',
            ar: 'يتصل العميل لاحقًا لتغيير الموعد.',
          },
        },
        {
          id: 'reschedule',
          target: 'ref-schedule.reschedule',
          action: { type: 'click' },
          caption: {
            en: 'The desk opens Reschedule.',
            ar: 'يفتح الاستقبال إعادة الجدولة.',
          },
        },
        {
          id: 'suggestion',
          target: 'ref-schedule.suggestion',
          action: { type: 'click' },
          caption: {
            en: 'The earliest slots that fit the service are suggested.',
            ar: 'تُقترح أقرب المواعيد المناسبة للخدمة.',
          },
          why: {
            en: 'No hunting through the grid while the customer waits on the line.',
            ar: 'لا بحث في الجدول والعميل ينتظر على الهاتف.',
          },
        },
        {
          id: 'confirm',
          target: 'ref-schedule.confirm-reschedule',
          action: { type: 'click' },
          until: {
            guide: 'ref-schedule.history',
            text: { en: 'Rescheduled', ar: 'أعيدت الجدولة' },
          },
          caption: {
            en: 'The move is checked again and kept in the history.',
            ar: 'يُفحص النقل مرة أخرى ويُحفظ في السجل.',
          },
        },
        {
          id: 'board',
          route: '/ref/schedule/board',
          target: 'ref-schedule.stats',
          caption: {
            en: 'On the floor, the arrival board shows today.',
            ar: 'في المركز، تعرض لوحة الوصول سيارات اليوم.',
          },
          say: {
            en: 'This is the screen on the wall tablet.',
            ar: 'هذه الشاشة على الجهاز المعلق في المركز.',
          },
        },
        {
          id: 'arrive',
          target: 'ref-schedule.arrive',
          action: { type: 'click' },
          caption: {
            en: 'A car drives in: one tap marks it arrived.',
            ar: 'تدخل سيارة: لمسة واحدة تسجل وصولها.',
          },
        },
        {
          id: 'lane-arrived',
          target: {
            guide: 'ref-schedule.lane',
            text: { en: 'Arrived', ar: 'وصلت' },
          },
          action: { type: 'click' },
          until: 'ref-schedule.start',
          caption: {
            en: 'It waits in Arrived.',
            ar: 'تنتظر في «وصلت».',
          },
        },
        {
          id: 'start',
          target: 'ref-schedule.start',
          action: { type: 'click' },
          caption: {
            en: 'A bay takes it: service starts.',
            ar: 'تستقبلها منصة: تبدأ الخدمة.',
          },
        },
        {
          id: 'lane-service',
          target: {
            guide: 'ref-schedule.lane',
            text: { en: 'In service', ar: 'قيد الخدمة' },
          },
          action: { type: 'click' },
          until: 'ref-schedule.finish',
          caption: { en: 'Now it is in service.', ar: 'وهي الآن قيد الخدمة.' },
        },
        {
          id: 'finish',
          target: 'ref-schedule.finish',
          action: { type: 'click' },
          caption: {
            en: 'Done: the car is ready for pickup.',
            ar: 'انتهت: السيارة جاهزة للاستلام.',
          },
        },
        {
          id: 'lane-ready',
          target: {
            guide: 'ref-schedule.lane',
            text: { en: 'Ready', ar: 'جاهزة' },
          },
          action: { type: 'click' },
          until: 'ref-schedule.collect',
          caption: {
            en: 'It waits for its owner.',
            ar: 'تنتظر صاحبها.',
          },
        },
        {
          id: 'collect',
          target: 'ref-schedule.collect',
          action: { type: 'click' },
          until: {
            guide: 'ref-schedule.lane',
            text: { en: 'Collected', ar: 'تم التسليم' },
          },
          caption: {
            en: 'Keys handed over; the visit is complete.',
            ar: 'سُلّمت المفاتيح واكتملت الزيارة.',
          },
        },
      ],
    },
  ],
})
