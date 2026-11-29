'use client';

import { useTranslation } from '@/shared/i18n/use-translation';
import { localizeUI } from '@/shared/i18n/translate';


import { getStudentGroupLabel } from '@/entities/student/model/groups';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft, Pencil, Archive, ArchiveRestore, Phone, MessageCircle, Send, AtSign,
  UserRound, Users, FileText,
} from 'lucide-react';
import { Breadcrumb } from '@/shared/ui/breadcrumb';
import { Button } from '@/shared/ui/button';
import { Badge } from '@/shared/ui/badge';
import { SectionCard } from '@/shared/ui/card';
import { EmptyState } from '@/shared/ui/empty-state';
import { Modal } from '@/shared/ui/modal';
import {
  useAppStore, useFamilyContactById, useContactStudentLinks, useStudents, useFamilyById,
} from '@/store/app-store';

import {
  PREFERRED_CONTACT_METHOD_LABELS,
  FAMILY_RELATION_LABELS,
  FAMILY_CONTACT_ROLE_LABELS,
} from '@/entities/family-contact/model/types';
import {
  formatWhatsappLink, formatTelegramLink, formatInstagramLink,
  formatContactRelation, getContactInitials,
} from '@/entities/family-contact/model/helpers';
import { cn } from '@/shared/lib/cn';
import { FamilyCourseSummary } from '@/widgets/course-billing/family-summary';

type Tab = 'children' | 'contacts' | 'notes' | 'support';

interface Props {
  /** The URL still uses `parentId` slug for backward compat — this is the FamilyContact id */
  contactId: string;
}

export function ParentDetail({ contactId }: Props) {
  const { t: translateText, locale } = useTranslation();

  const router = useRouter();
  const contact = useFamilyContactById(contactId);
  const links = useContactStudentLinks(contactId);
  const students = useStudents();
  const archiveFamilyContact = useAppStore((s) => s.archiveFamilyContact);
  const restoreFamilyContact = useAppStore((s) => s.restoreFamilyContact);

  const childRows = useMemo(() => {
    const map = new Map<string, typeof students[number]>(students.map((s) => [s.id, s]));
    return links
      .map((link) => ({ link, student: map.get(link.studentId) }))
      .filter((row): row is { link: typeof links[number]; student: typeof students[number] } => !!row.student);
  }, [links, students]);

  const family = useFamilyById(contact?.familyId ?? '');

  const [tab, setTab] = useState<Tab>('children');
  const [confirmArchive, setConfirmArchive] = useState(false);

  if (!contact) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4 text-center">
        <UserRound className="size-8 text-slate-300" />
        <p className="text-lg font-semibold text-slate-700">{translateText("Представитель не найден")}</p>
        <Button variant="outline" onClick={() => router.push('/families?tab=representatives')}>
          <ArrowLeft className="size-4" />{translateText("Назад к списку")}</Button>
      </div>
    );
  }

  const initials = getContactInitials(contact.fullName);

  function handleArchive() {
    archiveFamilyContact(contactId);
    setConfirmArchive(false);
  }

  function handleRestore() {
    restoreFamilyContact(contactId);
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: 'children', label: translateText(`Дети (${childRows.length})`) },
    { id: 'support', label: translateText('Оплата обучения') },
    { id: 'contacts', label: translateText('Контакты') },
    { id: 'notes', label: translateText('Заметки') },
  ];

  const familyId = contact.familyId;
  const isFamilyPrimary = family?.primaryContactId === contactId;
  const isFamilyBilling = family?.billingContactId === contactId;

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="sticky top-16 sm:top-14 z-10 bg-white/95 backdrop-blur-sm border-b border-slate-200 -mx-4 sm:-mx-6 xl:-mx-8 px-4 sm:px-6 xl:px-8 py-4">
        <Breadcrumb
          items={[
            { label: translateText('Семьи'), href: '/families' },
            { label: translateText('Представители'), href: '/families?tab=representatives' },
            { label: contact.fullName },
          ]}
        />
        <div className="flex flex-wrap items-center justify-between gap-4 mt-1">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/families?tab=representatives')}
              className="size-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 transition-colors shrink-0"
            >
              <ArrowLeft className="size-4" />
            </button>
            <div>
              <h1 className="text-xl font-bold text-slate-900">{contact.fullName}</h1>
              <p className="text-sm text-slate-500">{translateText("Представитель семьи")}{childRows.length > 0 && translateText(` · ${childRows.length} ${childRows.length === 1 ? translateText('ученик') : translateText('ученика')}`)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link href={`/parents/${contactId}/edit`}>
              <Button variant="outline" size="sm">
                <Pencil className="size-3.5" />{translateText("Редактировать")}</Button>
            </Link>
            {contact.isArchived ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleRestore}
                className="text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
              >
                <ArchiveRestore className="size-3.5" />{translateText("Восстановить")}</Button>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setConfirmArchive(true)}
                className="text-amber-600 hover:text-amber-700 hover:bg-amber-50"
              >
                <Archive className="size-3.5" />{translateText("В архив")}</Button>
            )}
          </div>
        </div>
      </div>

      {/* Profile card */}
      <div className="flex flex-wrap items-center gap-4 sm:gap-5 px-4 sm:px-6 py-5 bg-white rounded-2xl border border-slate-200">
        <div className="size-16 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-700 text-xl font-bold shrink-0">
          {initials || <UserRound className="size-7 text-emerald-400" />}
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="text-lg font-bold text-slate-900">{contact.fullName}</h2>
          <div className="flex items-center gap-2 mt-1 flex-wrap">
            {contact.isArchived && <Badge variant="slate">{translateText("В архиве")}</Badge>}
            {isFamilyPrimary && <Badge variant="emerald">{translateText("Основной контакт")}</Badge>}
            {isFamilyBilling && <Badge variant="info">{translateText("Плательщик (осн.)")}</Badge>}
            {contact.familyRelation && (
              <Badge variant="slate">
                {contact.familyRelation === 'other' && contact.customFamilyRelation
                  ? contact.customFamilyRelation
                  : localizeUI(FAMILY_RELATION_LABELS, locale)[contact.familyRelation]}
              </Badge>
            )}
            {contact.roles?.map((role) => (
              <Badge key={role} variant="slate" className="text-[10px]">
                {localizeUI(FAMILY_CONTACT_ROLE_LABELS, locale)[role]}
              </Badge>
            ))}
            {contact.customRoles?.map((role) => (
              <Badge key={role} variant="slate" className="text-[10px]">
                {role}
              </Badge>
            ))}
            {contact.preferredContact && (
              <Badge variant="slate">{translateText("Предпочитает:")}{localizeUI(PREFERRED_CONTACT_METHOD_LABELS, locale)[contact.preferredContact]}
              </Badge>
            )}
          </div>
        </div>
        {contact.whatsapp && (
          <a
            href={formatWhatsappLink(contact.whatsapp)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-green-50 text-green-700 hover:bg-green-100 transition-colors text-sm font-medium shrink-0"
          >
            <MessageCircle className="size-4" />
            WhatsApp
          </a>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-fit max-w-full overflow-x-auto">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              'px-4 py-2 rounded-lg text-sm font-medium transition-colors',
              tab === t.id
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {tab === 'children' && (
        <ChildrenTab rows={childRows} contactId={contactId} />
      )}
      {tab === 'support' && (
        <SupportTab familyId={familyId} />
      )}
      {tab === 'contacts' && (
        <ContactsTab contact={contact} />
      )}
      {tab === 'notes' && (
        <NotesTab contact={contact} />
      )}

      {/* Archive confirm */}
      <Modal
        isOpen={confirmArchive}
        onClose={() => setConfirmArchive(false)}
        size="sm"
        title={translateText("Отправить в архив?")}
        description={translateText(`«${contact.fullName}» будет скрыт из активного списка. Связи с учениками сохранятся.`)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmArchive(false)}>{translateText("Отмена")}</Button>
            <Button onClick={handleArchive}>
              <Archive className="size-4" />{translateText("В архив")}</Button>
          </>
        }
      >
        {childRows.length > 0 ? (
          <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">{translateText("У представителя")}{childRows.length}{' '}
            {childRows.length === 1 ? translateText('ученик') : translateText('ученика')}{translateText("— связи сохранятся, можно восстановить позже.")}</p>
        ) : (
          <p className="text-sm text-slate-500">{translateText("Связанных учеников нет — архивирование безопасно.")}</p>
        )}
      </Modal>
    </div>
  );
}

interface ChildRow {
  link: {
    id: string;
    relation: keyof typeof FAMILY_RELATION_LABELS;
    customRelation?: string;
    isPrimaryContact: boolean;
    canDecideEducation: boolean;
    canReceiveNotifications: boolean;
    isEmergencyContact: boolean;
    isBillingContact: boolean;
  };
  student: {
    id: string;
    fullName: string;
    age: number;
    group: string;
    totalPoints: number;
    avatar?: string;
  };
}

function ChildrenTab({ rows, contactId }: { rows: ChildRow[]; contactId: string }) {
  const { t: translateText, locale } = useTranslation();

  const router = useRouter();

  if (rows.length === 0) {
    return (
      <EmptyState
        icon={<Users className="size-5" />}
        title={translateText("Учеников не привязано")}
        description={translateText("Привяжите ученика через карточку семьи")}
      />
    );
  }

  return (
    <SectionCard title={translateText("Дети")} description={translateText("Ученики, привязанные к этому представителю")}>
      <div className="flex flex-col gap-2">
        {rows.map(({ link, student }) => {
          const initials = student.fullName.slice(0, 2).toUpperCase();
          const relationText = formatContactRelation(link, locale);
          return (
            <div
              key={link.id}
              onClick={() => router.push(`/students/${student.id}`)}
              className="flex items-start gap-3 p-3 rounded-xl hover:bg-slate-50 transition-colors group cursor-pointer"
            >
              <div className="size-9 rounded-full overflow-hidden bg-emerald-100 flex items-center justify-center text-emerald-700 text-xs font-bold shrink-0">
                {student.avatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={student.avatar} alt={student.fullName} className="size-full object-cover" />
                ) : initials}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-medium text-slate-900 group-hover:text-emerald-700 transition-colors">
                    {student.fullName}
                  </p>
                  <Badge variant="slate" className="text-[10px]">{relationText}</Badge>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  {student.age}{translateText(" лет · Группа ")}{getStudentGroupLabel(student.group)} · {student.totalPoints}{translateText("баллов")}</p>
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {link.isPrimaryContact && <Badge variant="emerald" className="text-[10px]">{translateText("Основной")}</Badge>}
                  {link.canDecideEducation && <Badge variant="slate" className="text-[10px]">{translateText("Решает")}</Badge>}
                  {link.canReceiveNotifications && <Badge variant="slate" className="text-[10px]">{translateText("Уведомления")}</Badge>}
                  {link.isEmergencyContact && <Badge variant="warning" className="text-[10px]">{translateText("Экстренный")}</Badge>}
                  {link.isBillingContact && <Badge variant="info" className="text-[10px]">{translateText("Платит")}</Badge>}
                </div>
              </div>
              <Link
                href={`/parents/${contactId}/edit`}
                onClick={(e) => e.stopPropagation()}
                className="flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-medium text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 transition-colors shrink-0 self-start mt-0.5"
              >
                <Pencil className="size-3" />{translateText("Роли")}</Link>
            </div>
          );
        })}
      </div>
    </SectionCard>
  );
}

function ContactsTab({ contact }: { contact: NonNullable<ReturnType<typeof useFamilyContactById>> }) {
  const { t: translateText } = useTranslation();

  const family = useFamilyById(contact.familyId);
  const displayAddress = contact.usesFamilyAddress ? family?.address : contact.address;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
      <SectionCard title={translateText("Контакты")} description={translateText("Все способы связи")}>
        <div className="flex flex-col gap-3">
          {displayAddress && (
            <ContactRow icon={<UserRound className="size-3.5 text-slate-400" />}>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">{translateText("Адрес")}</p>
              <p className="text-sm text-slate-700">{displayAddress}</p>
              {contact.usesFamilyAddress && <p className="text-[10px] text-slate-400">{translateText("Адрес семьи")}</p>}
            </ContactRow>
          )}
          {contact.whatsapp && (
            <ContactRow icon={<MessageCircle className="size-3.5 text-green-500" />}>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">WhatsApp</p>
              <a
                href={formatWhatsappLink(contact.whatsapp)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-green-600 hover:underline"
              >
                {contact.whatsapp}
              </a>
            </ContactRow>
          )}

          {contact.phone && (
            <ContactRow icon={<Phone className="size-3.5 text-slate-400" />}>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">{translateText("Телефон")}</p>
              <a href={`tel:${contact.phone}`} className="text-sm text-slate-700 hover:text-emerald-600">
                {contact.phone}
              </a>
            </ContactRow>
          )}

          {contact.telegram && (
            <ContactRow icon={<Send className="size-3.5 text-blue-500" />}>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Telegram</p>
              <a
                href={formatTelegramLink(contact.telegram)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-blue-500 hover:underline"
              >
                {contact.telegram}
              </a>
            </ContactRow>
          )}

          {contact.instagram && (
            <ContactRow icon={<AtSign className="size-3.5 text-pink-500" />}>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Instagram</p>
              <a
                href={formatInstagramLink(contact.instagram)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-pink-500 hover:underline"
              >
                {contact.instagram}
              </a>
            </ContactRow>
          )}
        </div>
      </SectionCard>
    </div>
  );
}

function NotesTab({ contact }: { contact: NonNullable<ReturnType<typeof useFamilyContactById>> }) {
  const { t: translateText } = useTranslation();

  const notes = contact.notes;

  if (!notes) {
    return (
      <EmptyState
        icon={<FileText className="size-5" />}
        title={translateText("Заметок пока нет")}
        description={translateText("Добавьте заметки при редактировании представителя")}
      />
    );
  }

  return (
    <SectionCard title={translateText("Заметки")}>
      <p className="text-sm text-slate-600 whitespace-pre-wrap">{notes}</p>
    </SectionCard>
  );
}

function SupportTab({ familyId }: { familyId: string }) {
  return <FamilyCourseSummary familyId={familyId} />;
}

function ContactRow({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <div className="size-7 rounded-lg bg-slate-100 flex items-center justify-center shrink-0 mt-0.5">
        {icon}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
