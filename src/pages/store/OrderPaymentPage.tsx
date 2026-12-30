import React, { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Copy,
  Check,
  ImagePlus,
  Clock,
  AlertTriangle,
  X,
  MapPin,
  ArrowRight,
  ShieldCheck,
  Package,
  Truck,
  XCircle,
  Printer,
  MessageCircle,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatSYP } from '../../utils/currency';
import { ShamCashLogo } from '../../components/common/ShamCashLogo';
import { SafeImage } from '../../components/common/SafeImage';
import { OrderReceiptModal } from '../../components/common/OrderReceiptModal';
import { buildStoreWhatsAppSupportUrl, canSubmitTransferProof } from '../../config/storeConfig';
import { compressImageFile } from '../../utils/imageCompression';

export const OrderPaymentPage: React.FC = () => {
  const { orderId } = useParams<{ orderId: string }>();
  const [searchParams] = useSearchParams();
  const justSubmitted = searchParams.get('submitted') === '1';

  const {
    orders,
    shamCashSettings,
    storeSettings,
    isShamCashReady,
    transferProofs,
    submitTransferProof,
    showToast,
  } = useStore();

  const order = orders.find((o) => o.id === orderId);
  const relatedProofs = transferProofs.filter((p) => p.orderId === orderId);
  const latestProof = relatedProofs[0];

  const [copied, setCopied] = useState(false);
  const [copiedAll, setCopiedAll] = useState(false);
  const [receiptImage, setReceiptImage] = useState('');
  const [senderName, setSenderName] = useState('');
  const [senderPhone, setSenderPhone] = useState('');
  const [transactionRef, setTransactionRef] = useState('');
  const [formError, setFormError] = useState('');
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);

  if (!order) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <AlertTriangle className="w-12 h-12 text-amber-400 mx-auto" />
        <h1 className="text-xl font-bold text-[#FAF8F5]">تعذر العثور على الطلب</h1>
        <p className="text-sm text-[#B5B0A6]">
          تأكدي من رقم الطلب أو راجعي قائمة طلباتكِ.
        </p>
        <Link
          to="/account/orders"
          className="inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-sm font-bold"
        >
          الذهاب إلى طلباتي
        </Link>
      </div>
    );
  }

  const canSubmit = canSubmitTransferProof({
    receiptImage,
    senderName,
    senderPhone,
  });

  const copyTextWithFallback = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const el = document.createElement('textarea');
      el.value = text;
      el.setAttribute('readonly', '');
      el.style.position = 'absolute';
      el.style.left = '-9999px';
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
  };

  const handleCopyAccount = async () => {
    if (!shamCashSettings.accountNumber) return;
    await copyTextWithFallback(shamCashSettings.accountNumber);
    setCopied(true);
    showToast('تم نسخ رقم حساب شام كاش', 'success');
    setTimeout(() => setCopied(false), 2200);
  };

  const handleCopyPaymentInfo = async () => {
    if (!shamCashSettings.accountNumber) return;
    const summary = [
      `متجر PICASSO – بيكاسو`,
      `اسم صاحب حساب شام كاش: ${shamCashSettings.accountHolderName}`,
      `رقم حساب شام كاش: ${shamCashSettings.accountNumber}`,
      `المبلغ المطلوب: ${formatSYP(order.totalAmount)}`,
      `رقم الطلب المرجعي: ${order.orderNumber}`,
    ].join('\n');
    await copyTextWithFallback(summary);
    setCopiedAll(true);
    showToast('تم نسخ كامل معلومات الدفع بنجاح', 'success');
    setTimeout(() => setCopiedAll(false), 2200);
  };

  const handleReceiptSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('يرجى اختيار ملف صورة صالح لإيصال التحويل', 'error');
      return;
    }
    try {
      const compressed = await compressImageFile(file, { maxDimension: 1280, quality: 0.82 });
      setReceiptImage(compressed.dataUrl);
      setFormError('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر ضغط صورة الإيصال', 'error');
    }
  };

  const handleProofSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) {
      setFormError('يرجى إرفاق صورة الإيصال، أو إدخال اسم صاحب الحوالة ورقم هاتفه معاً.');
      return;
    }
    setFormError('');
    const created = await submitTransferProof({
      orderId: order.id,
      receiptImage: receiptImage || undefined,
      senderName: senderName.trim() || undefined,
      senderPhone: senderPhone.trim() || undefined,
      transactionRef: transactionRef.trim() || undefined,
    });
    if (created) {
      setReceiptImage('');
      setSenderName('');
      setSenderPhone('');
      setTransactionRef('');
    }
  };

  const showPaymentForm =
    order.status === 'pending' || order.status === 'payment_rejected';

  const pickupAddress = storeSettings.officialPickupAddress;
  const isHomeDelivery = order.deliveryMethod === 'home_delivery';
  const deliveryFee = Math.max(0, Number(order.deliveryFeeSyp ?? 0));

  const currentStageIndex =
    order.status === 'cancelled'
      ? -1
      : order.status === 'pending' || order.status === 'payment_rejected'
      ? 0
      : order.status === 'payment_review'
      ? 1
      : order.status === 'paid'
      ? 2
      : 3;

  const progressSteps = [
    { key: 'registered', label: 'تم التسجيل' },
    { key: 'review', label: 'مراجعة التحويل' },
    { key: 'paid', label: 'تأكيد الدفع' },
    { key: 'ready', label: isHomeDelivery ? 'التجهيز والتوصيل' : 'التجهيز والاستلام' },
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          to="/account/orders"
          className="inline-flex items-center gap-1.5 text-xs text-[#B5B0A6] hover:text-[#D4AF37] min-h-[44px]"
        >
          <ArrowRight className="w-4 h-4" />
          <span>عرض طلباتي</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2.5">
          {storeSettings.whatsappNumber && (
            <a
              href={buildStoreWhatsAppSupportUrl(
                storeSettings.whatsappNumber,
                `مرحباً فريق PICASSO، أستفسر عن طلبي رقم ${order.orderNumber}.`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[38px] px-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-xs font-semibold text-emerald-300 inline-flex items-center gap-1.5 hover:bg-emerald-500/25 transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>دعم واتساب المباشر</span>
            </a>
          )}
          <button
            type="button"
            onClick={() => setIsReceiptOpen(true)}
            className="min-h-[38px] px-3.5 rounded-xl bg-[#19191F] border border-[#D4AF37]/30 text-xs font-semibold text-[#D4AF37] inline-flex items-center gap-1.5 hover:bg-[#D4AF37] hover:text-[#0A0A0C] transition-colors"
          >
            <Printer className="w-4 h-4" />
            <span>طباعة الوصل</span>
          </button>
          <span className="text-xs text-[#B5B0A6] tabular-nums" dir="ltr">
            {order.orderNumber}
          </span>
        </div>
      </div>

      {/* Visual Order Progress Stepper */}
      {order.status !== 'cancelled' && (
        <div className="bg-[#121216] border border-white/[0.08] rounded-2xl p-4 sm:p-5">
          <div className="grid grid-cols-4 gap-2">
            {progressSteps.map((step, idx) => {
              const completed = idx < currentStageIndex || order.status === 'delivered';
              const active = idx === currentStageIndex && order.status !== 'delivered';
              return (
                <div key={step.key} className="flex flex-col items-center text-center gap-2">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border transition-colors ${
                      completed
                        ? 'bg-emerald-500/20 border-emerald-500/60 text-emerald-300'
                        : active
                        ? 'bg-[#D4AF37] border-[#D4AF37] text-[#0A0A0C]'
                        : 'bg-[#19191F] border-white/10 text-[#7C776E]'
                    }`}
                  >
                    {completed ? <Check className="w-4 h-4" /> : idx + 1}
                  </div>
                  <span
                    className={`text-[11px] sm:text-xs font-medium leading-tight ${
                      completed || active ? 'text-[#FAF8F5]' : 'text-[#7C776E]'
                    }`}
                  >
                    {step.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Order Confirmation Banner (immediately after creating order or while pending) */}
      {(justSubmitted || order.status === 'pending') && (
        <div className="bg-[#121216] border border-[#D4AF37]/30 rounded-2xl p-6 space-y-3">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-7 h-7 text-[#D4AF37] shrink-0" />
            <h1 className="text-xl font-bold text-[#FAF8F5]">شكراً لاختيارك PICASSO</h1>
          </div>
          <div className="text-sm text-[#B5B0A6] leading-relaxed space-y-1.5">
            <p className="text-[#FAF8F5] font-semibold">تم تسجيل طلبك بنجاح.</p>
            <p>
              رقم طلبك المرجعي:{' '}
              <span className="text-[#D4AF37] font-bold tabular-nums" dir="ltr">
                {order.orderNumber}
              </span>
              .
            </p>
            <p>
              {isHomeDelivery
                ? 'سيبقى طلبكِ بانتظار تأكيد عملية الدفع من إدارة المتجر، وبعد تأكيد التحويل ستصلكِ رسالة واتساب بتفاصيل طلبكِ وتنسيق التوصيل إلى عنوانكِ.'
                : 'سيبقى طلبك بانتظار تأكيد عملية الدفع من إدارة المتجر، وبعد تأكيد التحويل ستصلك رسالة واتساب تتضمن تفاصيل طلبك وإمكانية استلامه من متجرنا.'}
            </p>
            <p className="text-xs text-[#D4AF37]/90">
              ملاحظة: لا يتم خصم الكمية من المخزون أو بدء {isHomeDelivery ? 'التوصيل' : 'التجهيز'} إلا بعد تأكيد عملية الدفع من الإدارة.
            </p>
          </div>
          <div className="pt-2 border-t border-white/[0.06] flex items-center gap-2 text-xs text-[#D4AF37]">
            {isHomeDelivery ? (
              <>
                <Truck className="w-4 h-4 shrink-0" />
                <span>
                  توصيل للمنزل: {order.city} — {order.address} ({deliveryFee > 0 ? formatSYP(deliveryFee) : 'مجاني'})
                </span>
              </>
            ) : (
              <>
                <MapPin className="w-4 h-4 shrink-0" />
                <span>عنوان متجرنا: {pickupAddress}</span>
              </>
            )}
          </div>
        </div>
      )}

      {/* Status: Payment Under Review */}
      {order.status === 'payment_review' && (
        <div className="bg-[#121216] border border-[#D4AF37]/35 rounded-2xl p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-3">
            <Clock className="w-8 h-8 text-[#D4AF37] shrink-0" />
            <div>
              <h2 className="text-lg font-bold text-[#FAF8F5]">
                تم استلام إثبات التحويل وبانتظار مراجعة الدفع
              </h2>
              <p className="text-xs text-[#B5B0A6] mt-0.5">
                يقوم فريق الإدارة بمراجعة الحوالة يدوياً وتأكيد وصول المبلغ.
              </p>
            </div>
          </div>

          {latestProof && (
            <div className="bg-[#19191F] border border-white/[0.06] rounded-xl p-4 text-xs text-[#B5B0A6] space-y-1.5">
              <p>
                تاريخ الإرسال:{' '}
                <span className="text-[#FAF8F5] tabular-nums" dir="ltr">
                  {latestProof.submittedAt}
                </span>
              </p>
              {latestProof.senderName && (
                <p>
                  اسم صاحب الحوالة:{' '}
                  <span className="text-[#FAF8F5]">{latestProof.senderName}</span>
                </p>
              )}
              {latestProof.senderPhone && (
                <p>
                  رقم هاتف المحوّل:{' '}
                  <span className="text-[#FAF8F5] tabular-nums" dir="ltr">
                    {latestProof.senderPhone}
                  </span>
                </p>
              )}
              {latestProof.transactionRef && (
                <p>
                  رقم العملية:{' '}
                  <span className="text-[#FAF8F5] tabular-nums" dir="ltr">
                    {latestProof.transactionRef}
                  </span>
                </p>
              )}
              {latestProof.receiptImage && (
                <div className="pt-2">
                  <img
                    src={latestProof.receiptImage}
                    alt="صورة إيصال التحويل المرسلة"
                    className="h-32 rounded-lg border border-white/10 object-cover"
                  />
                </div>
              )}
            </div>
          )}

          <p className="text-xs text-[#B5B0A6]">
            {isHomeDelivery ? (
              <>
                بعد تأكيد التحويل من إدارة المتجر ستصلكِ رسالة واتساب بتفاصيل الطلب وتنسيق التوصيل إلى{' '}
                <span className="text-[#D4AF37]">{order.city} — {order.address}</span>.
              </>
            ) : (
              <>
                بعد تأكيد التحويل من إدارة المتجر ستصلكِ رسالة واتساب بتفاصيل الطلب وإمكانية الاستلام من{' '}
                <span className="text-[#D4AF37]">{pickupAddress}</span>.
              </>
            )}
          </p>
        </div>
      )}

      {/* Status: Paid */}
      {order.status === 'paid' && (
        <div className="bg-[#121216] border border-emerald-500/35 rounded-2xl p-6 sm:p-8 space-y-3">
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-8 h-8 text-emerald-400 shrink-0" />
            <div>
              <h2 className="text-lg font-bold text-[#FAF8F5]">تم تأكيد استلام الدفع بنجاح</h2>
              <p className="text-xs text-emerald-300 mt-0.5">حالة الطلب: مدفوع</p>
            </div>
          </div>
          <p className="text-sm text-[#B5B0A6] leading-relaxed">
            تمت مطابقة الحوالة وتأكيد دفع مبلغ{' '}
            <span className="text-[#D4AF37] font-bold tabular-nums">
              {formatSYP(order.totalAmount)}
            </span>
            .{' '}
            {isHomeDelivery ? (
              <>
                عنوان التوصيل: <strong className="text-[#FAF8F5]">{order.city} — {order.address}</strong>.
              </>
            ) : (
              <>
                عنوان الاستلام الرسمي: <strong className="text-[#FAF8F5]">{pickupAddress}</strong>.
              </>
            )}
          </p>
        </div>
      )}

      {/* Status: Confirmed */}
      {order.status === 'confirmed' && (
        <div className="bg-[#121216] border border-[#D4AF37]/35 rounded-2xl p-6 sm:p-8 space-y-3">
          <div className="flex items-center gap-3">
            <Package className="w-8 h-8 text-[#D4AF37] shrink-0" />
            <div>
              <h2 className="text-lg font-bold text-[#FAF8F5]">تم تجهيز الطلب وتأكيده</h2>
              <p className="text-xs text-[#D4AF37] mt-0.5">حالة الطلب: مؤكد</p>
            </div>
          </div>
          <p className="text-sm text-[#B5B0A6] leading-relaxed">
            {isHomeDelivery ? (
              <>
                طلبكِ مؤكد وجاري تجهيزه للتوصيل إلى <strong className="text-[#FAF8F5]">{order.city} — {order.address}</strong>.
              </>
            ) : (
              <>
                طلبكِ مؤكد وجاهز للتسليم في <strong className="text-[#FAF8F5]">{pickupAddress}</strong>.
              </>
            )}
          </p>
        </div>
      )}

      {/* Status: Shipping / Ready for pickup */}
      {order.status === 'shipping' && (
        <div className="bg-[#121216] border border-sky-400/35 rounded-2xl p-6 sm:p-8 space-y-3">
          <div className="flex items-center gap-3">
            <Truck className="w-8 h-8 text-sky-300 shrink-0" />
            <div>
              <h2 className="text-lg font-bold text-[#FAF8F5]">
                {isHomeDelivery ? 'الطلب قيد التوصيل إلى عنوانكِ' : 'الطلب قيد التسليم / جاهز للاستلام'}
              </h2>
              <p className="text-xs text-sky-300 mt-0.5">حالة الطلب: قيد التوصيل</p>
            </div>
          </div>
          <p className="text-sm text-[#B5B0A6] leading-relaxed">
            {isHomeDelivery ? (
              <>
                عنوان التوصيل المعتمد: <strong className="text-[#FAF8F5]">{order.city} — {order.address}</strong>.
              </>
            ) : (
              <>
                عنوان الاستلام المعتمد: <strong className="text-[#FAF8F5]">{pickupAddress}</strong>.
              </>
            )}
          </p>
        </div>
      )}

      {/* Status: Delivered */}
      {order.status === 'delivered' && (
        <div className="bg-[#121216] border border-emerald-500/35 rounded-2xl p-6 sm:p-8 space-y-3">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-8 h-8 text-emerald-400 shrink-0" />
            <div>
              <h2 className="text-lg font-bold text-[#FAF8F5]">تم تسليم الطلب بنجاح</h2>
              <p className="text-xs text-emerald-300 mt-0.5">حالة الطلب: مكتمل ومسلّم</p>
            </div>
          </div>
          <p className="text-sm text-[#B5B0A6]">شكراً لتسوقكِ من متجر PICASSO.</p>
        </div>
      )}

      {/* Status: Cancelled */}
      {order.status === 'cancelled' && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-2xl p-6 space-y-2">
          <div className="flex items-center gap-2 text-red-300 font-bold text-base">
            <XCircle className="w-6 h-6 shrink-0" />
            <span>تم إلغاء هذا الطلب</span>
          </div>
          <p className="text-xs text-red-200/80">
            لأي استفسار حول هذا الطلب يمكنكِ التواصل مع إدارة المتجر مباشرة.
          </p>
        </div>
      )}

      {/* Status: Rejected Proof Alert */}
      {order.status === 'payment_rejected' && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-2xl p-5 space-y-2">
          <div className="flex items-center gap-2 text-red-300 font-bold text-sm">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <span>تم رفض إثبات التحويل السابق — يرجى إعادة الإرسال</span>
          </div>
          {latestProof?.rejectionReason && (
            <p className="text-xs text-red-200 leading-relaxed">
              سبب الرفض من الإدارة: {latestProof.rejectionReason}
            </p>
          )}
        </div>
      )}

      {/* Full Order Details Card */}
      <section className="bg-[#121216] border border-white/[0.08] rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.06]">
          <h2 className="text-base font-bold text-[#FAF8F5]">تفاصيل الطلب والمنتجات</h2>
          <span className="text-xs text-[#B5B0A6] tabular-nums" dir="ltr">
            {order.createdAt}
          </span>
        </div>

        <div className="space-y-3">
          {order.items.map((item, idx) => (
            <div
              key={`${order.id}-detail-${idx}`}
              className="flex items-center gap-3.5 pb-3 border-b border-white/[0.04] last:border-b-0 last:pb-0"
            >
              <div className="w-16 h-14 rounded-xl overflow-hidden bg-[#19191F] shrink-0">
                <SafeImage
                  src={item.image}
                  alt={item.productName}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-[#FAF8F5] truncate">{item.productName}</p>
                <p className="text-xs text-[#B5B0A6]">
                  اللون: {item.colorName}
                  {item.size ? ` · المقاس: ${item.size}` : ''} · الكمية: {item.quantity}
                </p>
              </div>
              <div className="text-left shrink-0">
                <span className="text-xs font-bold text-[#D4AF37] tabular-nums">
                  {formatSYP(item.unitPrice * item.quantity)}
                </span>
              </div>
            </div>
          ))}
        </div>

        <div className="pt-3 border-t border-white/[0.06] grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#B5B0A6]">
          <div className="space-y-1">
            <p>
              العميلة: <span className="text-[#FAF8F5] font-medium">{order.customerName}</span>
            </p>
            <p>
              رقم الهاتف:{' '}
              <span className="text-[#FAF8F5] tabular-nums" dir="ltr">
                {order.customerPhone}
              </span>
            </p>
            <p>
              طريقة الاستلام:{' '}
              <span className="text-[#D4AF37] font-semibold">
                {isHomeDelivery ? `توصيل للمنزل (${order.city})` : 'استلام من المتجر'}
              </span>
            </p>
          </div>
          <div className="sm:text-left space-y-1">
            <p>
              {isHomeDelivery ? 'عنوان التوصيل: ' : 'موقع الاستلام: '}
              <span className="text-[#FAF8F5]">
                {isHomeDelivery ? `${order.city} — ${order.address}` : order.address || pickupAddress}
              </span>
            </p>
            {isHomeDelivery && (
              <p>
                أجرة التوصيل:{' '}
                <span className={`font-semibold tabular-nums ${deliveryFee > 0 ? 'text-[#D4AF37]' : 'text-emerald-300'}`}>
                  {deliveryFee > 0 ? formatSYP(deliveryFee) : 'مجاني'}
                </span>
              </p>
            )}
            <p>
              الإجمالي المطلوب:{' '}
              <span className="text-sm font-bold text-[#D4AF37] tabular-nums">
                {formatSYP(order.totalAmount)}
              </span>
            </p>
          </div>
        </div>
      </section>

      {/* ShamCash Payment Information & Transfer Proof Form */}
      {showPaymentForm && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* ShamCash Store Account Info */}
          <section className="lg:col-span-6 bg-[#121216] border border-white/[0.08] rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
              <ShamCashLogo />
              <div className="text-left">
                <span className="block text-[11px] text-[#B5B0A6]">المبلغ المطلوب تحويله</span>
                <span className="text-lg font-bold text-[#D4AF37] tabular-nums">
                  {formatSYP(order.totalAmount)}
                </span>
              </div>
            </div>

            {!isShamCashReady ? (
              <div className="p-5 rounded-xl bg-[#19191F] border border-amber-500/30 space-y-2 text-sm">
                <div className="flex items-center gap-2 text-amber-300 font-bold">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>بيانات حساب شام كاش قيد الإعداد</span>
                </div>
                <p className="text-xs text-[#B5B0A6] leading-relaxed">
                  لم تقم إدارة المتجر بإضافة رقم حساب شام كاش المعتمد بعد. تم حفظ طلبكِ برقم{' '}
                  <span className="text-[#FAF8F5] font-semibold tabular-nums" dir="ltr">
                    {order.orderNumber}
                  </span>{' '}
                  ويمكنكِ العودة لإتمام التحويل فور تفعيل الحساب من الإدارة.
                </p>
              </div>
            ) : (
              <>
                <p className="text-sm text-[#FAF8F5] leading-relaxed bg-[#19191F] border border-white/[0.06] rounded-xl p-4">
                  {shamCashSettings.welcomeMessage ||
                    'أهلاً بكِ في PICASSO. يرجى تحويل قيمة الطلب عبر تطبيق شام كاش باستخدام البيانات التالية، ثم إرسال إثبات التحويل لمراجعته وتأكيده.'}
                </p>

                <div className="space-y-3 bg-[#0E0E12] border border-[#D4AF37]/25 rounded-xl p-4">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#B5B0A6]">اسم صاحب الحساب:</span>
                    <span className="font-bold text-[#FAF8F5]">
                      {shamCashSettings.accountHolderName}
                    </span>
                  </div>

                  <div className="pt-2 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="block text-[11px] text-[#B5B0A6]">رقم حساب شام كاش</span>
                      <span
                        className="text-base font-bold text-[#D4AF37] tabular-nums tracking-wide"
                        dir="ltr"
                      >
                        {shamCashSettings.accountNumber}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCopyAccount}
                        className="min-h-[42px] px-3.5 rounded-xl bg-[#19191F] border border-[#D4AF37]/40 text-xs font-semibold text-[#FAF8F5] inline-flex items-center gap-1.5 hover:border-[#D4AF37] transition-colors"
                      >
                        {copied ? (
                          <>
                            <Check className="w-4 h-4 text-emerald-400" />
                            <span>تم النسخ</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-4 h-4 text-[#D4AF37]" />
                            <span>نسخ رقم الحساب</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={handleCopyPaymentInfo}
                        className="min-h-[42px] px-3.5 rounded-xl bg-[#19191F] border border-white/15 text-xs font-semibold text-[#B5B0A6] inline-flex items-center gap-1.5 hover:border-[#D4AF37] hover:text-[#FAF8F5] transition-colors"
                      >
                        {copiedAll ? (
                          <>
                            <Check className="w-4 h-4 text-emerald-400" />
                            <span>تم نسخ المعلومات</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-4 h-4 text-[#D4AF37]" />
                            <span>نسخ معلومات الدفع</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {shamCashSettings.qrCodeImage && (
                    <div className="pt-3 border-t border-white/[0.06] flex flex-col items-center gap-2">
                      <span className="text-xs text-[#B5B0A6]">رمز الاستجابة السريع (QR Code)</span>
                      <div className="p-2 bg-white rounded-xl">
                        <img
                          src={shamCashSettings.qrCodeImage}
                          alt="رمز QR لحساب شام كاش"
                          className="w-40 h-40 object-contain"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Clear Transfer Instructions */}
                <div className="space-y-2 text-xs text-[#B5B0A6] leading-relaxed">
                  <h3 className="font-bold text-[#FAF8F5]">تعليمات التحويل:</h3>
                  <ol className="list-decimal list-inside space-y-1">
                    <li>افتحي تطبيق شام كاش واختاري تحويل إلى حساب أو امسحي رمز QR.</li>
                    <li>أدخلي رقم الحساب الموضح أعلاه وحوّلي المبلغ الإجمالي بدقة.</li>
                    <li>أرفقي صورة الإيصال أو أدخلي اسم صاحب الحوالة ورقم هاتفه في النموذج المقابل.</li>
                    <li>ستتم مراجعة الحوالة من الإدارة وتأكيدها عبر رسالة واتساب.</li>
                  </ol>
                </div>
              </>
            )}
          </section>

          {/* Transfer Proof Submission Form */}
          <section className="lg:col-span-6 bg-[#121216] border border-white/[0.08] rounded-2xl p-6 space-y-4">
            <div>
              <h2 className="text-base font-bold text-[#D4AF37]">إرسال إثبات التحويل</h2>
              <p className="text-xs text-[#B5B0A6] mt-1">
                يمكنكِ الاكتفاء برفع صورة الإيصال، أو إدخال اسم المحوّل ورقم هاتفه معاً، أو إرفاقهما معاً.
              </p>
            </div>

            {!isShamCashReady ? (
              <p className="text-xs text-[#7C776E] py-4">
                يتاح إرسال إثبات التحويل بمجرد إعداد بيانات حساب شام كاش من قِبل إدارة المتجر.
              </p>
            ) : (
              <form onSubmit={handleProofSubmit} className="space-y-4">
                {formError && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300"
                  >
                    {formError}
                  </div>
                )}

                {/* Receipt Image Upload (Android WebView Gallery Friendly) */}
                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-[#B5B0A6]">
                    صورة إيصال التحويل
                  </span>
                  {receiptImage ? (
                    <div className="relative rounded-xl overflow-hidden border border-[#D4AF37]/30 bg-[#19191F] p-2">
                      <img
                        src={receiptImage}
                        alt="معاينة إيصال التحويل"
                        className="w-full max-h-48 object-contain rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={() => setReceiptImage('')}
                        aria-label="إزالة صورة الإيصال"
                        className="absolute top-3 left-3 min-h-[36px] min-w-[36px] rounded-full bg-black/80 text-white flex items-center justify-center"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <label className="flex flex-col items-center justify-center gap-2 min-h-[104px] p-4 rounded-xl border border-dashed border-[#D4AF37]/40 bg-[#19191F] cursor-pointer hover:border-[#D4AF37] transition-colors">
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleReceiptSelect}
                        className="sr-only"
                      />
                      <ImagePlus className="w-6 h-6 text-[#D4AF37]" />
                      <span className="text-xs text-[#B5B0A6]">
                        اضغطي لإرفاق صورة الإيصال من المعرض
                      </span>
                    </label>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="sender-name" className="block text-xs font-medium text-[#B5B0A6]">
                    اسم صاحب الحوالة
                  </label>
                  <input
                    id="sender-name"
                    type="text"
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder="الاسم كما يظهر في تطبيق شام كاش"
                    className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="sender-phone" className="block text-xs font-medium text-[#B5B0A6]">
                    رقم هاتف المحوّل
                  </label>
                  <input
                    id="sender-phone"
                    type="tel"
                    dir="ltr"
                    value={senderPhone}
                    onChange={(e) => setSenderPhone(e.target.value)}
                    placeholder="09XX XXX XXX"
                    className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] text-right focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="tx-ref" className="block text-xs font-medium text-[#B5B0A6]">
                    رقم العملية (اختياري)
                  </label>
                  <input
                    id="tx-ref"
                    type="text"
                    dir="ltr"
                    value={transactionRef}
                    onChange={(e) => setTransactionRef(e.target.value)}
                    placeholder="مثال: TX-98412"
                    className="w-full h-11 px-3.5 rounded-xl bg-[#19191F] border border-white/10 text-sm text-[#FAF8F5] text-right focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={!canSubmit}
                  className={`w-full min-h-[48px] rounded-xl text-sm font-bold transition-colors ${
                    canSubmit
                      ? 'bg-[#D4AF37] text-[#0A0A0C] hover:bg-[#E5C76B]'
                      : 'bg-[#19191F] text-[#7C776E] border border-white/10 cursor-not-allowed'
                  }`}
                >
                  تأكيد أنني حولت المبلغ وإرسال الإثبات
                </button>
              </form>
            )}
          </section>
        </div>
      )}

      {isReceiptOpen && (
        <OrderReceiptModal
          order={order}
          storeName={storeSettings.storeName}
          pickupAddress={pickupAddress}
          onClose={() => setIsReceiptOpen(false)}
        />
      )}
    </div>
  );
};

