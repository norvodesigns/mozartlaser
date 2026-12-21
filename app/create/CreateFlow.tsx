'use client';

import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useCart } from '@/components/CartProvider';
import { reveal } from '@/lib/reveal';
import { formatPrice } from '@/lib/format';
import { OrderFileError, uploadOrderFile } from '@/lib/order-files';
import type { Product, ProductImage } from '@/lib/products';
import {
  BULK_THRESHOLD,
  FONTS,
  FONT_SIZES,
  FONT_STACKS,
  ORDER_ENDPOINT,
  PERSONALIZE_FALLBACK,
  PLACEMENTS,
  blankForms,
  personalizePrices,
  unitPrice,
} from '@/lib/custom';
import {
  type OptionField,
  type OptionValues,
  type ProductOptions,
  describeOptions,
  optionsFor,
  singleTextField,
  validateOptions,
} from '@/lib/product-options';

type Mode = 'personalize' | 'scratch';

type Errors = Partial<Record<string, string>>;

type Upload = {
  status: 'idle' | 'uploading' | 'done' | 'error';
  /** Share sent so far, 0–1. */
  progress: number;
  /** Where the stored file lives, once it's up. */
  url: string;
  message?: string;
};
const NO_UPLOAD: Upload = { status: 'idle', progress: 0, url: '' };
/** Matches the dashboard's order-files route. */
const MAX_FILE_BYTES = 25 * 1024 * 1024;

const STEPS = ['The piece', 'The engraving', 'Your details'];

/** All the picker draws. The page sends only this, not the catalogue. */
export type PickerProduct = Pick<Product, 'slug' | 'name' | 'images' | 'personalizePrice'>;

/** A plain shop bookmark, for the gift set's "which bookmark" choice. */
export type BookmarkChoice = { slug: string; name: string };

type HandOffValue = { slug: string | null; text: string };

/**
 * A product page hands over ?product=&text= when somebody types engraving
 * text and presses Personalize. Read here, inside its own Suspense boundary,
 * so the page itself can be static and prefetched. A layout effect, so
 * arriving from that button commits straight onto step two before the first
 * paint rather than flashing step one.
 */
function HandOff({ onHandOff }: { onHandOff: (value: HandOffValue) => void }) {
  const params = useSearchParams();
  const slug = params.get('product');
  const text = (params.get('text') ?? '').slice(0, 60);
  useLayoutEffect(() => {
    if (slug || text) onHandOff({ slug, text });
  }, [slug, text, onHandOff]);
  return null;
}

export function CreateFlow({
  products,
  bookmarks,
}: {
  products: PickerProduct[];
  bookmarks: BookmarkChoice[];
}) {
  const { add } = useCart();
  const formRef = useRef<HTMLFormElement>(null);
  const topRef = useRef<HTMLDivElement>(null);

  const [step, setStep] = useState(0);
  const [reached, setReached] = useState(0);
  const [mode, setMode] = useState<Mode>('personalize');
  const [slug, setSlug] = useState(products[0]?.slug ?? '');
  const [blankId, setBlankId] = useState(blankForms[0]?.id ?? '');

  const [text, setText] = useState('');
  const [font, setFont] = useState('');
  const [fontSize, setFontSize] = useState('');
  const [placement, setPlacement] = useState('');
  const [filePlacement, setFilePlacement] = useState('');
  const [changes, setChanges] = useState('');
  const [notes, setNotes] = useState('');
  /** Answers to a piece's own form (see lib/product-options). */
  const [optionValues, setOptionValues] = useState<OptionValues>({});
  const [fileName, setFileName] = useState('');
  const [upload, setUpload] = useState<Upload>(NO_UPLOAD);
  const fileRef = useRef<File | null>(null);
  const uploadRun = useRef<AbortController | null>(null);

  const [quantity, setQuantity] = useState(1);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [emailConfirm, setEmailConfirm] = useState('');

  const [errors, setErrors] = useState<Errors>({});
  const [submitted, setSubmitted] = useState(false);

  const product = products.find((p) => p.slug === slug);
  const blank = blankForms.find((b) => b.id === blankId);
  /** The piece's own form, when it has one. Null means the general form. */
  const tailored: ProductOptions | null = mode === 'personalize' ? optionsFor(slug) : null;
  const bookmarkName = useCallback(
    (value: string) => bookmarks.find((b) => b.slug === value)?.name ?? value,
    [bookmarks],
  );
  const tailoredRows = useMemo(
    () => (tailored ? describeOptions(tailored, optionValues, bookmarkName) : []),
    [tailored, optionValues, bookmarkName],
  );

  function setOption(key: string, value: string | string[]) {
    setOptionValues((current) => ({ ...current, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  }

  // A different piece asks different things; answers for the last one don't carry.
  function chooseSlug(next: string) {
    if (next !== slug) setOptionValues({});
    setSlug(next);
  }

  const base =
    mode === 'personalize'
      ? (product?.personalizePrice ?? personalizePrices[slug] ?? PERSONALIZE_FALLBACK)
      : (blank?.price ?? 0);

  const each = unitPrice(base, quantity, mode === 'scratch');
  const total = each * quantity;
  const bulkApplies = mode === 'scratch' && quantity >= BULK_THRESHOLD;

  const pieceName = useMemo(
    () => (mode === 'personalize' ? (product?.name ?? '') : (blank?.name ?? '')),
    [mode, product, blank],
  );
  const pieceImage: ProductImage | null =
    mode === 'personalize'
      ? (product?.images[0] ?? null)
      : blank
        ? { src: blank.image, width: blank.width, height: blank.height }
        : null;

  /**
   * One short word, shown in each face. The whole string truncates to the
   * same "For Elean…" in all eight tiles, which compares nothing — the point
   * of the samples is to tell the faces apart.
   */
  const sample = useMemo(() => {
    const first = text.trim().split(/\s+/)[0] ?? '';
    return first.slice(0, 10) || 'Abc';
  }, [text]);

  // Moving between steps replaces the whole panel. Without this you land
  // halfway down the next step on a phone, looking at a field with no heading.
  // Only on a change — arriving straight on step 2 keeps the page intro in
  // view rather than jumping past it on load.
  const lastStep = useRef(step);
  useEffect(() => {
    if (step === lastStep.current) return;
    lastStep.current = step;
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [step]);

  // Typing engraving text on a product page and pressing Personalize means
  // the piece is already chosen, so start on the engraving step with the
  // text in place. "The piece" stays done and clickable to change it. The
  // ref moves with it, so arriving there doesn't scroll past the page intro.
  const handOff = useCallback(
    ({ slug: requested, text: carried }: HandOffValue) => {
      const known = requested && products.some((p) => p.slug === requested) ? requested : null;
      if (known) setSlug(known);
      const options = known ? optionsFor(known) : null;

      // A piece with its own form: the piece is chosen, so skip straight past
      // step one. If the product page already took the one thing it asks for
      // (the rune bookmark's name) and it's valid, go on to the details.
      if (known && options) {
        const field = singleTextField(options);
        let target = 1;
        if (field && carried.trim()) {
          const values = { [field.key]: carried.slice(0, field.maxLength) };
          setOptionValues(values);
          if (Object.keys(validateOptions(options, values, false)).length === 0) target = 2;
        }
        lastStep.current = target;
        setStep(target);
        setReached(target);
        return;
      }

      if (carried) setText(carried);
      if (known && carried.trim()) {
        lastStep.current = 1;
        setStep(1);
        setReached(1);
      }
    },
    [products],
  );

  /* The file is stored the moment it's chosen, so by the time the customer
     has filled in their details it's usually already up. It used to ride
     along in the hidden order form below, which the page removed as soon as
     the customer finished — so it was never actually sent. */
  function startUpload(file: File) {
    uploadRun.current?.abort();
    const run = new AbortController();
    uploadRun.current = run;
    setUpload({ status: 'uploading', progress: 0, url: '' });
    uploadOrderFile(
      file,
      (progress) => {
        if (!run.signal.aborted) setUpload((u) => ({ ...u, progress }));
      },
      run.signal
    ).then(
      (url) => {
        if (!run.signal.aborted) setUpload({ status: 'done', progress: 1, url });
      },
      (error: unknown) => {
        if (run.signal.aborted) return;
        const message =
          error instanceof OrderFileError ? error.message : 'We couldn’t upload that file. Try again.';
        setUpload({ status: 'error', progress: 0, url: '', message });
      }
    );
  }

  function chooseFile(file: File | null) {
    fileRef.current = file;
    setFileName(file ? file.name : '');
    setErrors((e) => ({ ...e, file: undefined }));
    if (file && file.size > MAX_FILE_BYTES) {
      uploadRun.current?.abort();
      setUpload({ ...NO_UPLOAD, status: 'error', message: 'That file is over 25 MB. Try a smaller copy of it.' });
    } else if (file) startUpload(file);
    else {
      uploadRun.current?.abort();
      setUpload(NO_UPLOAD);
    }
  }

  function retryUpload() {
    if (fileRef.current) startUpload(fileRef.current);
  }

  function validateStep(index: number): boolean {
    const next: Errors = {};

    if (index === 1) {
      if (tailored) {
        Object.assign(next, validateOptions(tailored, optionValues, !!fileName));
      } else if (mode === 'personalize') {
        // The old flow made font, size and placement conditional on text.
        if (text.trim()) {
          if (!font) next.font = 'Pick the font you want the text cut in.';
          if (!fontSize) next.fontSize = 'Pick how large the text should be.';
          if (!placement.trim())
            next.placement = 'Say where on the piece the text should sit.';
        }
        if (fileName && !filePlacement.trim()) {
          next.filePlacement = 'Say where the uploaded design should go.';
        }
        if (!text.trim() && !fileName && !notes.trim()) {
          next.text =
            'Add engraving text, upload a design, or tell us what you want in the notes.';
        }
      } else if (!changes.trim()) {
        next.changes = 'Describe what you want made so we can price and draw it.';
      }
    }

    // Can't move on with a file that failed to upload: the order would arrive
    // naming a file nobody has.
    if (index === 1 && fileName && upload.status === 'error') {
      next.file = upload.message ?? 'Your file didn’t upload. Try again, or remove it.';
    }

    if (index === 2) {
      if (!name.trim()) next.name = 'Add your name so we know whose order this is.';
      if (!email.trim()) {
        next.email = 'Add an email so we can send your proof.';
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        next.email = 'Check the email address — we could not read that one.';
      }
      if (email.trim() !== emailConfirm.trim()) {
        next.emailConfirm = 'Type the same email again so we know it is right.';
      }
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function goTo(index: number) {
    setErrors({});
    setStep(index);
  }

  function goNext() {
    if (!validateStep(step)) return;
    const next = Math.min(step + 1, STEPS.length - 1);
    setReached((r) => Math.max(r, next));
    setStep(next);
    setErrors({});
  }

  function goBack() {
    setErrors({});
    setStep((current) => Math.max(current - 1, 0));
  }

  function handleSubmit() {
    // A file can fail after the customer has moved on to their details. Take
    // them back to it, where the error and "Try again" are.
    if (fileName && upload.status === 'error') {
      setErrors({ file: upload.message ?? 'Your file didn’t upload. Try again, or remove it.' });
      setStep(1);
      return;
    }
    if (!validateStep(2)) return;
    // The button waits while a file is still going up; this is the backstop.
    if (fileName && upload.status !== 'done') return;

    const oneLine = (value: string) => value.replace(/\s+/g, ' ').trim();
    const detail = (
      tailored
        ? [
            ...tailoredRows.map((row) => `${row.label}: ${oneLine(row.value) || 'None'}`),
            ...(hasUploadField(tailored)
              ? [`File: ${fileName || 'None'}`, ...(upload.url ? [`File link: ${upload.url}`] : [])]
              : []),
            ...(tailored.notes ? [`Notes: ${oneLine(notes) || 'None'}`] : []),
            `Quantity: ${quantity}`,
          ]
        : [
            `Text: ${text.trim() || 'None'}`,
            `Font: ${font || 'None'}`,
            `Size: ${fontSize || 'None'}`,
            `Placement: ${placement.trim() || 'None'}`,
            `File: ${fileName || 'None'}`,
            ...(upload.url ? [`File link: ${upload.url}`] : []),
            `File placement: ${filePlacement.trim() || 'None'}`,
            `Quantity: ${quantity}${bulkApplies ? ', bulk discount 10%' : ''}`,
          ]
    ).join('\n');

    // The order-form email. It now carries a link to the stored file rather
    // than the file itself, so the post is small and finishes in a moment;
    // the frame it posts into stays on the page after this (see `relay`).
    formRef.current?.submit();

    add({
      name: `${pieceName} — made to order`,
      price: total,
      priceId: null,
      detail,
      // The shop piece it's made from, which sets its shipping rate at checkout.
      slug: mode === 'personalize' ? slug : undefined,
    });

    // This flow is the only place that collects a name/email — the plain
    // cart never does. Stashed here so the success page can attach them to
    // the order it submits once the cart reaches checkout; see ClearCart.
    try {
      window.localStorage.setItem('lastOrderContact', JSON.stringify({ name, email }));
    } catch {
      /* Storage can be unavailable; the order still submits without contact info. */
    }

    setSubmitted(true);
  }

  const relay = (
    <>
        {/* The order-form email posts into a hidden frame, so it needs no
            cross-origin request. This is rendered in both states below: the
            frame used to be removed along with the flow the instant the
            customer finished, which cancelled the post — no email, no file. */}
        <iframe name="order-frame" title="Order submission" style={{ display: 'none' }} />
        <form
          ref={formRef}
          method="POST"
          action={ORDER_ENDPOINT}
          encType="multipart/form-data"
          target="order-frame"
          style={{ display: 'none' }}
          aria-hidden="true"
        >
          <input type="hidden" name="subject" value="New Custom Order from Mozart Laser" />
          <input type="hidden" name="from_name" value="MozartLaser.com" />
          <input
            type="hidden"
            name="flow_type"
            value={mode === 'personalize' ? 'customize-existing' : 'create-your-own'}
          />
          <input type="hidden" name="product" value={pieceName} />
          <input type="hidden" name="selected_product" value={pieceName} />
          {/* A piece with its own form sends its answers as the engraving,
              one "Label: value" per line, and leaves the type to the studio. */}
          <input
            type="hidden"
            name="engraved_text"
            value={
              tailored
                ? tailoredRows
                    .filter((row) => row.value)
                    .map((row) => `${row.label}: ${row.value}`)
                    .join('\n')
                : text
            }
          />
          <input type="hidden" name="font" value={tailored ? 'Set to match the design' : font} />
          <input type="hidden" name="font_size" value={tailored ? '' : fontSize} />
          <input type="hidden" name="text_location" value={tailored ? '' : placement} />
          <input type="hidden" name="file_placement" value={filePlacement} />
          <input type="hidden" name="custom_file_placement" value={filePlacement} />
          <input type="hidden" name="custom_changes" value={changes} />
          <input type="hidden" name="additional_notes" value={notes} />
          <input type="hidden" name="total_price" value={total.toFixed(2)} />
          <input type="hidden" name="order_quantity" value={quantity} />
          <input type="hidden" name="customer_name" value={name} />
          <input type="hidden" name="replyto" value={email} />
          <input type="hidden" name="design_file_name" value={fileName} />
          <input type="hidden" name="design_file_link" value={upload.url} />
        </form>
    </>
  );

  const done = (
      <div className="done" {...reveal('stagger')}>
        <p className="eyebrow">Order started</p>
        <h2>
          We have your <em>details</em>
        </h2>
        <p className="lede">
          Your piece is in the cart and the brief is with us. We will email a proof to{' '}
          {email} before anything is cut.
        </p>
        <div className="row">
          <a href="/products" className="btn btn--secondary">
            Keep browsing
          </a>
        </div>
      </div>
  );

  const canRevisit = (index: number) => index <= reached;

  // The relay comes first and in the same place in both states, so React
  // keeps the very same frame and form when the flow gives way to the
  // confirmation. Anywhere else, React rebuilds them on that switch, and
  // discarding the frame cancels the post that was just sent into it.
  return (
    <>
      {relay}
      {submitted ? (
        done
      ) : (
      <>
      <Suspense fallback={null}>
        <HandOff onHandOff={handOff} />
      </Suspense>
      <div className="build" ref={topRef}>
        <div className="build__main">
          <ol className="progress" {...reveal('fade')}>
            {STEPS.map((label, index) => (
              <li
                key={label}
                aria-current={index === step ? 'step' : undefined}
                data-done={index < step ? 'true' : undefined}
              >
                <button
                  type="button"
                  className="progress__go"
                  onClick={() => canRevisit(index) && goTo(index)}
                  disabled={!canRevisit(index)}
                >
                  <span className="progress__n" aria-hidden="true">
                    {index + 1}
                  </span>
                  {label}
                </button>
              </li>
            ))}
          </ol>

          {step === 0 ? (
            <div className="panel" {...reveal()}>
              <Field label="Where are we starting?">
                <div className="picks picks--wide">
                  <Pick
                    pressed={mode === 'personalize'}
                    onClick={() => setMode('personalize')}
                    title="Personalize a piece from the shop"
                    note="We take an existing design and add your name, date or photo."
                  />
                  <Pick
                    pressed={mode === 'scratch'}
                    onClick={() => setMode('scratch')}
                    title="Design something new"
                    note="You describe it, we draw it and cut it on blank stock."
                  />
                </div>
              </Field>

              {mode === 'personalize' ? (
                <Field
                  label="Which piece"
                  hint={`Personalising is ${formatPrice(base)} — that covers the proof and the extra setup on the laser.`}
                >
                  <div className="picker" role="group" aria-label="Choose a piece">
                    {products.map((item) => (
                      <Tile
                        key={item.slug}
                        pressed={slug === item.slug}
                        onClick={() => chooseSlug(item.slug)}
                        image={item.images[0] ?? null}
                        title={item.name}
                        note={formatPrice(
                          item.personalizePrice ??
                            personalizePrices[item.slug] ??
                            PERSONALIZE_FALLBACK,
                        )}
                      />
                    ))}
                  </div>
                </Field>
              ) : (
                <Field
                  label="Blank stock"
                  hint="Pick the shape and size. We cut your design into it."
                >
                  <div className="picker" role="group" aria-label="Choose blank stock">
                    {blankForms.map((form) => (
                      <Tile
                        key={form.id}
                        pressed={blankId === form.id}
                        onClick={() => setBlankId(form.id)}
                        image={{
                          src: form.image,
                          width: form.width,
                          height: form.height,
                        }}
                        title={form.name}
                        note={`${formatPrice(form.price)} each`}
                      />
                    ))}
                  </div>
                </Field>
              )}
            </div>
          ) : null}

          {step === 1 ? (
            <div className="panel" {...reveal()}>
              {tailored ? (
                <>
                  {tailored.fields.map((field) => (
                    <OptionInput
                      key={field.key}
                      field={field}
                      value={optionValues[field.key]}
                      onChange={(value) => setOption(field.key, value)}
                      error={errors[field.key]}
                      bookmarks={bookmarks}
                      upload={
                        field.kind === 'upload' ? (
                          <UploadField
                            label={field.label}
                            hint={field.hint}
                            placementField={false}
                            fileName={fileName}
                            upload={upload}
                            onFile={(file) => {
                              chooseFile(file);
                              setErrors((e) => ({ ...e, [field.key]: undefined }));
                            }}
                            onRetry={retryUpload}
                            filePlacement={filePlacement}
                            setFilePlacement={setFilePlacement}
                            fileError={errors.file ?? errors[field.key]}
                          />
                        ) : null
                      }
                    />
                  ))}

                  {tailored.notes ? (
                    <div className="ml-field">
                      <label className="ml-field__label" htmlFor="notes">
                        Anything else
                      </label>
                      <textarea
                        id="notes"
                        className="ml-field__input"
                        rows={3}
                        value={notes}
                        onChange={(event) => setNotes(event.target.value)}
                      />
                      {tailored.notesHint ? (
                        <p className="ml-field__hint">{tailored.notesHint}</p>
                      ) : null}
                    </div>
                  ) : null}

                  {proofNote(tailored) ? (
                    <p className="ml-field__hint">{proofNote(tailored)}</p>
                  ) : null}
                </>
              ) : mode === 'personalize' ? (
                <>
                  <div
                    className={
                      errors.text ? 'ml-field ml-field--invalid' : 'ml-field'
                    }
                  >
                    <label className="ml-field__label" htmlFor="engraved-text">
                      Engraved text
                    </label>
                    <input
                      id="engraved-text"
                      className="ml-field__input"
                      value={text}
                      maxLength={60}
                      onChange={(event) => setText(event.target.value)}
                      aria-describedby="engraved-text-note"
                      placeholder="A name, a date, a line of scripture"
                    />
                    <p
                      className={errors.text ? 'ml-field__error' : 'ml-field__hint'}
                      id="engraved-text-note"
                    >
                      {errors.text ??
                        'Leave it empty if the piece only needs a design.'}
                    </p>
                  </div>

                  <Field
                    label={`Font${text.trim() ? '' : ' (once you add text)'}`}
                    error={errors.font}
                  >
                    <div className="picks" role="group" aria-label="Font">
                      {FONTS.map((item) => (
                        <button
                          key={item}
                          type="button"
                          className="pick pick--font"
                          aria-pressed={font === item}
                          onClick={() => setFont(item)}
                        >
                          <span
                            className="pick__sample"
                            style={{ fontFamily: FONT_STACKS[item] ?? item }}
                          >
                            {sample}
                          </span>
                          <span className="pick__note">{item}</span>
                        </button>
                      ))}
                    </div>
                  </Field>

                  <Field label="Text size" error={errors.fontSize}>
                    <div className="picks picks--row" role="group" aria-label="Text size">
                      {FONT_SIZES.map((item) => (
                        <button
                          key={item}
                          type="button"
                          className="pill"
                          aria-pressed={fontSize === item}
                          onClick={() => setFontSize(item)}
                        >
                          {item}
                        </button>
                      ))}
                    </div>
                  </Field>

                  <Field
                    label="Where the text sits"
                    hint="Pick the closest one. Anything unusual goes in the notes below."
                    error={errors.placement}
                  >
                    <div className="picks picks--row" role="group" aria-label="Placement">
                      {PLACEMENTS.map((item) => (
                        <button
                          key={item}
                          type="button"
                          className="pill"
                          aria-pressed={placement === item}
                          onClick={() => setPlacement(item)}
                        >
                          {item}
                        </button>
                      ))}
                    </div>
                  </Field>

                  <UploadField
                    fileName={fileName}
                    upload={upload}
                    onFile={chooseFile}
                    onRetry={retryUpload}
                    filePlacement={filePlacement}
                    setFilePlacement={setFilePlacement}
                    error={errors.filePlacement}
                    fileError={errors.file}
                  />

                  <div className="ml-field">
                    <label className="ml-field__label" htmlFor="notes">
                      Anything else
                    </label>
                    <textarea
                      id="notes"
                      className="ml-field__input"
                      rows={3}
                      value={notes}
                      onChange={(event) => setNotes(event.target.value)}
                    />
                    <p className="ml-field__hint">
                      Gift deadlines, a second side, a change to the original design.
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <div
                    className={errors.changes ? 'ml-field ml-field--invalid' : 'ml-field'}
                  >
                    <label className="ml-field__label" htmlFor="changes">
                      What you want made
                    </label>
                    <textarea
                      id="changes"
                      className="ml-field__input"
                      rows={6}
                      value={changes}
                      onChange={(event) => setChanges(event.target.value)}
                      placeholder="The design, the words, the feel of it."
                    />
                    <p className={errors.changes ? 'ml-field__error' : 'ml-field__hint'}>
                      {errors.changes ??
                        'The more you give us, the closer the first proof lands.'}
                    </p>
                  </div>

                  <UploadField
                    fileName={fileName}
                    upload={upload}
                    onFile={chooseFile}
                    onRetry={retryUpload}
                    filePlacement={filePlacement}
                    setFilePlacement={setFilePlacement}
                    error={errors.filePlacement}
                    fileError={errors.file}
                  />
                </>
              )}

              {!tailored || hasUploadField(tailored) ? (
              <div className="callout">
                <p className="callout__title">Graphic design work</p>
                <p className="callout__body">
                  Photographs should be simple, with a clear subject against a plain
                  background. If a design needs drawing from scratch there is an
                  additional fee — email{' '}
                  <a href="mailto:mozartlaser@gmail.com">mozartlaser@gmail.com</a> and
                  we will quote it.
                </p>
              </div>
              ) : null}
            </div>
          ) : null}

          {step === 2 ? (
            <div className="panel" {...reveal()}>
              <Field
                label="How many"
                hint={
                  mode === 'scratch'
                    ? `${BULK_THRESHOLD} or more of one design takes 10% off.`
                    : undefined
                }
              >
                <span className="qty qty--lg">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="One fewer"
                  >
                    −
                  </button>
                  <span aria-live="polite">{quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => q + 1)}
                    aria-label="One more"
                  >
                    +
                  </button>
                </span>
              </Field>

              <div className="form-grid">
                <div className={errors.name ? 'ml-field ml-field--invalid' : 'ml-field'}>
                  <label className="ml-field__label" htmlFor="your-name">
                    Your name
                  </label>
                  <input
                    id="your-name"
                    className="ml-field__input"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    autoComplete="name"
                  />
                  {errors.name ? <p className="ml-field__error">{errors.name}</p> : null}
                </div>

                <div className={errors.email ? 'ml-field ml-field--invalid' : 'ml-field'}>
                  <label className="ml-field__label" htmlFor="your-email">
                    Email
                  </label>
                  <input
                    id="your-email"
                    className="ml-field__input"
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    autoComplete="email"
                  />
                  <p className={errors.email ? 'ml-field__error' : 'ml-field__hint'}>
                    {errors.email ?? 'This is where the proof goes.'}
                  </p>
                </div>

                <div
                  className={
                    errors.emailConfirm
                      ? 'ml-field ml-field--invalid span-2'
                      : 'ml-field span-2'
                  }
                >
                  <label className="ml-field__label" htmlFor="your-email-confirm">
                    Confirm email
                  </label>
                  <input
                    id="your-email-confirm"
                    className="ml-field__input"
                    type="email"
                    value={emailConfirm}
                    onChange={(event) => setEmailConfirm(event.target.value)}
                    autoComplete="email"
                  />
                  {errors.emailConfirm ? (
                    <p className="ml-field__error">{errors.emailConfirm}</p>
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}

          <div className="form-actions">
            {step > 0 ? (
              <button type="button" className="btn btn--secondary" onClick={goBack}>
                Back
              </button>
            ) : null}
            {step < 2 ? (
              <button type="button" className="btn" onClick={goNext}>
                Next
              </button>
            ) : (
              <button
                type="button"
                className="btn btn--lg"
                onClick={handleSubmit}
                disabled={!!fileName && upload.status === 'uploading'}
              >
                {fileName && upload.status === 'uploading'
                  ? `Uploading your file · ${Math.round(upload.progress * 100)}%`
                  : `Add to cart · ${formatPrice(total)}`}
              </button>
            )}
          </div>
        </div>

        {/* The piece, the running spec and the price, visible the whole way
            through. Filling in a brief for something you cannot see was the
            main reason this flow felt like paperwork. */}
        <aside className="build__aside" aria-label="Your piece so far" {...reveal()}>
          <div className="build__head">
            <span className="build__stage">
              {pieceImage ? (
                <Image
                  key={pieceImage.src}
                  src={pieceImage.src}
                  alt={pieceName}
                  width={pieceImage.width}
                  height={pieceImage.height}
                  sizes="(max-width: 900px) 96px, 320px"
                />
              ) : null}
            </span>
            <div className="build__id">
              <p className="eyebrow">
                {mode === 'personalize' ? 'Personalised' : 'Made to order'}
              </p>
              <p className="build__name">{pieceName || 'Pick a piece'}</p>
            </div>
          </div>

          <dl className="spec-list">
            {tailored ? (
              <>
                {tailoredRows.map((row) => (
                  <SpecRow key={row.label} label={row.label} value={row.value} />
                ))}
                {tailored.notes ? <SpecRow label="Notes" value={notes.trim()} /> : null}
              </>
            ) : mode === 'personalize' ? (
              <>
                <SpecRow label="Text" value={text.trim()} />
                <SpecRow label="Font" value={font} />
                <SpecRow label="Size" value={fontSize} />
                <SpecRow label="Placement" value={placement} />
              </>
            ) : (
              <SpecRow label="Brief" value={changes.trim()} />
            )}
            <SpecRow label="Design file" value={fileName} />
            <SpecRow label="Quantity" value={quantity > 1 ? String(quantity) : ''} />
          </dl>

          <p className="build__price">
            <span>
              {quantity > 1 ? `${formatPrice(each)} each` : 'Total'}
              {bulkApplies ? ' · 10% off' : ''}
            </span>
            <strong className="tabular">{formatPrice(total)}</strong>
          </p>
          <p className="caption">
            Nothing is cut until you approve a proof. Ships in 3–5 days.
          </p>
        </aside>
      </div>
      </>
      )}
    </>
  );
}

/** A labelled group. Fieldset/legend can't be laid out reliably, so this. */
function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="field" role="group" aria-label={label}>
      <p className="field__label">{label}</p>
      {children}
      {error ? (
        <p className="ml-field__error">{error}</p>
      ) : hint ? (
        <p className="ml-field__hint">{hint}</p>
      ) : null}
    </div>
  );
}

function Pick({
  pressed,
  onClick,
  title,
  note,
}: {
  pressed: boolean;
  onClick: () => void;
  title: string;
  note: string;
}) {
  return (
    <button type="button" className="pick" aria-pressed={pressed} onClick={onClick}>
      <span className="pick__title">{title}</span>
      <span className="pick__note">{note}</span>
    </button>
  );
}

function Tile({
  pressed,
  onClick,
  image,
  title,
  note,
}: {
  pressed: boolean;
  onClick: () => void;
  image: ProductImage | null;
  title: string;
  note: string;
}) {
  return (
    <button type="button" className="tile" aria-pressed={pressed} onClick={onClick}>
      <span className="tile__media">
        {image ? (
          <Image
            src={image.src}
            alt=""
            width={image.width}
            height={image.height}
            sizes="(max-width: 560px) 96px, 116px"
            quality={60}
          />
        ) : null}
      </span>
      <span className="tile__name">{title}</span>
      <span className="tile__note">{note}</span>
    </button>
  );
}

function SpecRow({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <div className="spec-list__row">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function UploadField({
  label = 'Upload a design or photo',
  hint = 'Optional. A photo or a design — JPG, PNG or PDF, up to 25 MB.',
  placementField = true,
  fileName,
  upload,
  onFile,
  onRetry,
  filePlacement,
  setFilePlacement,
  error,
  fileError,
}: {
  label?: string;
  hint?: string;
  /** Ask where the design goes. Off for a piece whose layout is set. */
  placementField?: boolean;
  fileName: string;
  upload: Upload;
  onFile: (file: File | null) => void;
  onRetry: () => void;
  filePlacement: string;
  setFilePlacement: (value: string) => void;
  error?: string;
  fileError?: string;
}) {
  const failed = upload.status === 'error';
  const note = !fileName
    ? 'Or drag one in'
    : upload.status === 'uploading'
      ? `Uploading · ${Math.round(upload.progress * 100)}%`
      : upload.status === 'done'
        ? 'Uploaded — tap to replace'
        : 'Not uploaded';
  const problem = fileError ?? (failed ? upload.message : undefined);

  return (
    <>
      <Field label={label} hint={hint}>
        {/* The native file input is unstyleable, so it sits invisibly over a
            drop zone we can style. The label still drives it, so the keyboard
            and screen readers get the real control. */}
        <label className="drop" data-filled={fileName || undefined} data-state={fileName ? upload.status : undefined}>
          <input
            type="file"
            accept="image/*,application/pdf"
            onChange={(event) => {
              const file = event.target.files?.[0] ?? null;
              // Cleared so choosing the same file again still counts as a change.
              event.target.value = '';
              onFile(file);
            }}
          />
          <span className="drop__title">{fileName ? fileName : 'Choose an image'}</span>
          <span className="drop__note" aria-live="polite">
            {note}
          </span>
          {fileName && upload.status !== 'idle' ? (
            <span className="drop__bar" aria-hidden="true">
              <span style={{ transform: `scaleX(${upload.status === 'done' ? 1 : upload.progress})` }} />
            </span>
          ) : null}
        </label>
        {fileName ? (
          <div className="drop__actions">
            {failed ? (
              <button type="button" className="btn btn--sm" onClick={onRetry}>
                Try again
              </button>
            ) : null}
            <button type="button" className="btn btn--secondary btn--sm" onClick={() => onFile(null)}>
              Remove file
            </button>
          </div>
        ) : null}
        {problem ? <p className="ml-field__error">{problem}</p> : null}
      </Field>

      {fileName && placementField ? (
        <div className={error ? 'ml-field ml-field--invalid' : 'ml-field'}>
          <label className="ml-field__label" htmlFor="file-placement">
            Where the design goes
          </label>
          <input
            id="file-placement"
            className="ml-field__input"
            value={filePlacement}
            onChange={(event) => setFilePlacement(event.target.value)}
          />
          {error ? <p className="ml-field__error">{error}</p> : null}
        </div>
      ) : null}
    </>
  );
}

/** What happens next, said only where it's true for the piece. */
function proofNote(options: ProductOptions): string | null {
  const lettering = options.fields.some((f) => f.kind === 'text' || f.kind === 'list' || f.kind === 'letter');
  if (lettering) return 'We set the lettering to suit the design and email you a proof before anything is cut.';
  if (hasUploadField(options)) return 'We email you a proof before anything is cut.';
  return null;
}

function hasUploadField(options: ProductOptions): boolean {
  return options.fields.some((field) => field.kind === 'upload');
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

/** One field of a piece's own form. */
function OptionInput({
  field,
  value,
  onChange,
  error,
  bookmarks,
  upload,
}: {
  field: OptionField;
  value: string | string[] | undefined;
  onChange: (value: string | string[]) => void;
  error?: string;
  bookmarks: BookmarkChoice[];
  upload: React.ReactNode;
}) {
  const id = `option-${field.key}`;

  if (field.kind === 'upload') return <>{upload}</>;

  if (field.kind === 'text') {
    const text = typeof value === 'string' ? value : '';
    return (
      <div className={error ? 'ml-field ml-field--invalid' : 'ml-field'}>
        <label className="ml-field__label" htmlFor={id}>
          {field.label}
        </label>
        <input
          id={id}
          className="ml-field__input"
          value={text}
          maxLength={field.maxLength}
          onChange={(event) => onChange(event.target.value)}
          placeholder={field.placeholder}
          aria-describedby={`${id}-note`}
          autoComplete="off"
        />
        <p className={error ? 'ml-field__error' : 'ml-field__hint'} id={`${id}-note`}>
          {error ?? field.hint}{' '}
          {!error ? (
            <>
              <span className="tabular">{text.length}</span>/{field.maxLength} characters.
            </>
          ) : null}
        </p>
      </div>
    );
  }

  if (field.kind === 'list') {
    const items = Array.isArray(value) ? value : [];
    return (
      <Field label={field.label} hint={field.hint} error={error}>
        <div className="form-grid">
          {Array.from({ length: field.count }, (_, index) => (
            <div className="ml-field" key={index}>
              <label className="ml-field__label" htmlFor={`${id}-${index}`}>
                {field.itemLabel} {index + 1}
              </label>
              <input
                id={`${id}-${index}`}
                className="ml-field__input"
                value={items[index] ?? ''}
                maxLength={field.maxLength}
                autoComplete="off"
                onChange={(event) => {
                  const next = Array.from({ length: field.count }, (_, i) => items[i] ?? '');
                  next[index] = event.target.value;
                  onChange(next);
                }}
              />
            </div>
          ))}
        </div>
      </Field>
    );
  }

  if (field.kind === 'letter') {
    return (
      <Field label={field.label} hint={field.hint} error={error}>
        <div className="picks picks--row" role="group" aria-label={field.label}>
          {ALPHABET.map((letter) => (
            <button
              key={letter}
              type="button"
              className="pill"
              aria-pressed={value === letter}
              onClick={() => onChange(letter)}
            >
              {letter}
            </button>
          ))}
        </div>
      </Field>
    );
  }

  // bookmark
  return (
    <Field label={field.label} hint={field.hint} error={error}>
      <div className="picks picks--row" role="group" aria-label={field.label}>
        {bookmarks.map((bookmark) => (
          <button
            key={bookmark.slug}
            type="button"
            className="pill"
            aria-pressed={value === bookmark.slug}
            onClick={() => onChange(bookmark.slug)}
          >
            {bookmark.name}
          </button>
        ))}
      </div>
    </Field>
  );
}
