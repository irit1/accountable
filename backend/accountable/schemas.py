"""Common request and response types shared by the API endpoints."""

from datetime import date, datetime, timezone
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, BeforeValidator, ConfigDict, Field, PlainSerializer, StringConstraints

from accountable.tables import MAX_CENTS


Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
ContactStatus = Literal["lead", "qualified", "customer"]
UserActivityType = Literal["note", "call", "email"]
PositiveId = Annotated[int, Field(strict=True, gt=0)]
Probability = Annotated[int, Field(strict=True, ge=0, le=100)]


def validate_cents(value: str) -> str:
    normalized = value.lstrip("0") or "0"
    if len(normalized) > 19 or int(normalized) > MAX_CENTS:
        raise ValueError("Amount exceeds the supported deal value.")
    return normalized


DealCents = Annotated[
    str,
    StringConstraints(strict=True, pattern=r"^[0-9]+$"),
    AfterValidator(validate_cents),
]
TotalCents = Annotated[str, StringConstraints(strict=True, pattern=r"^[0-9]+$")]


def calendar_date(value):
    if type(value) is date:
        return value
    if isinstance(value, str):
        try:
            result = date.fromisoformat(value)
        except ValueError:
            pass
        else:
            if result.isoformat() == value:
                return result
    raise ValueError("Enter a calendar date in YYYY-MM-DD format.")


def parse_timestamp(value):
    if isinstance(value, datetime):
        return value
    if isinstance(value, str) and "T" in value:
        try:
            return datetime.fromisoformat(value)
        except ValueError:
            pass
    raise ValueError("Enter an ISO timestamp with a time zone.")


def aware_timestamp(value: datetime) -> datetime:
    if value.utcoffset() is None:
        raise ValueError("Enter a timestamp with a time zone.")
    return value.astimezone(timezone.utc)


def timestamp_text(value: datetime) -> str:
    return value.astimezone(timezone.utc).isoformat(timespec="microseconds").replace("+00:00", "Z")


CalendarDate = Annotated[date, BeforeValidator(calendar_date)]
Timestamp = Annotated[datetime, BeforeValidator(parse_timestamp), AfterValidator(aware_timestamp), PlainSerializer(timestamp_text, return_type=str, when_used="json")]


class InputModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class RecordMetadata(BaseModel):
    id: PositiveId
    created_at: Timestamp
    updated_at: Timestamp
    deleted_at: Timestamp | None


class RecordSummary(BaseModel):
    id: PositiveId
    name: str
    deleted: bool


class ContactSummary(RecordSummary):
    is_relevant: bool


class StageMetadata(BaseModel):
    stage: Stage
    label: str
    default_probability: Probability


class Meta(BaseModel):
    stages: list[StageMetadata]
    contact_statuses: list[ContactStatus]
    activity_types: list[UserActivityType]
    today: CalendarDate


class ErrorDetails(BaseModel):
    code: str
    message: str
    fields: dict[str, str] = Field(default_factory=dict)


class ErrorResponse(BaseModel):
    error: ErrorDetails

# Record input and output contracts.

from typing import Generic, TypeVar
from urllib.parse import urlsplit

from email_validator import EmailNotValidError, validate_email
from pydantic import HttpUrl, TypeAdapter, field_validator


def optional_text(value):
    if isinstance(value, str):
        return value.strip() or None
    return value


def normalize_website(value: str) -> str:
    if "://" not in value:
        value = "https://" + value
    try:
        # Restrict the scheme and require a real hostname; allow no credentials.
        parts = urlsplit(value)
        if parts.scheme not in {"http", "https"} or parts.username is not None or not parts.hostname:
            raise ValueError
        url = TypeAdapter(HttpUrl).validate_python(value)
    except ValueError:
        raise ValueError("Enter a valid HTTP or HTTPS website.") from None
    return str(url)


def normalize_email(value: str) -> str:
    try:
        return validate_email(value, check_deliverability=False, globally_deliverable=False).normalized
    except EmailNotValidError:
        raise ValueError("Enter a valid work email address.") from None


Name = Annotated[str, StringConstraints(strict=True, strip_whitespace=True, min_length=1)]
OptionalText = Annotated[str | None, BeforeValidator(optional_text)]
Website = Annotated[str | None, BeforeValidator(optional_text), AfterValidator(lambda value: normalize_website(value) if value is not None else None)]
WorkEmail = Annotated[str | None, BeforeValidator(optional_text), AfterValidator(lambda value: normalize_email(value) if value is not None else None)]


class OrganizationCreate(InputModel):
    name: Name
    website: Website = None
    industry: OptionalText = None
    notes: OptionalText = None


class OrganizationUpdate(InputModel):
    name: Name | None = None
    website: Website = None
    industry: OptionalText = None
    notes: OptionalText = None

    @field_validator("name")
    @classmethod
    def required_name(cls, value):
        if value is None:
            raise ValueError("Enter a name.")
        return value


class ContactCreate(InputModel):
    name: Name
    organization_id: PositiveId
    email: WorkEmail = None
    phone: OptionalText = None
    job_title: OptionalText = None
    status: ContactStatus = "lead"
    is_relevant: Annotated[bool, Field(strict=True)] = True


class ContactUpdate(InputModel):
    name: Name | None = None
    organization_id: PositiveId | None = None
    email: WorkEmail = None
    phone: OptionalText = None
    job_title: OptionalText = None
    status: ContactStatus | None = None
    is_relevant: Annotated[bool, Field(strict=True)] | None = None

    @field_validator("name", "organization_id", "status", "is_relevant")
    @classmethod
    def required_contact_field(cls, value):
        if value is None:
            raise ValueError("This field is required.")
        return value


class DealCreate(InputModel):
    name: Name
    organization_id: PositiveId
    main_contact_id: PositiveId | None = None
    stage: Stage = "new"
    value_cents: DealCents
    expected_close_date: CalendarDate | None = None


class DealUpdate(InputModel):
    name: Name | None = None
    organization_id: PositiveId | None = None
    main_contact_id: PositiveId | None = None
    stage: Stage | None = None
    value_cents: DealCents | None = None
    probability: Probability | None = None
    expected_close_date: CalendarDate | None = None
    actual_close_date: CalendarDate | None = None

    @field_validator("name", "organization_id", "stage", "value_cents", "probability")
    @classmethod
    def required_deal_field(cls, value):
        if value is None:
            raise ValueError("This field is required.")
        return value


class DealMove(InputModel):
    source_stage: Stage
    stage: Stage
    destination_index: Annotated[int, Field(strict=True, ge=0)]
    expected_close_date: CalendarDate | None = None


class Organization(RecordMetadata):
    name: str
    website: str | None
    industry: str | None
    notes: str | None
    contacts_count: int
    deals_count: int


class Contact(RecordMetadata):
    name: str
    organization_id: PositiveId
    organization: RecordSummary
    email: str | None
    phone: str | None
    job_title: str | None
    status: ContactStatus
    is_relevant: bool


class Deal(RecordMetadata):
    name: str
    organization_id: PositiveId
    organization: RecordSummary
    main_contact_id: PositiveId | None
    main_contact: ContactSummary | None
    stage: Stage
    value_cents: TotalCents
    probability: Probability
    expected_close_date: CalendarDate | None
    actual_close_date: CalendarDate | None
    position: int


class SavedDeal(Deal):
    today: CalendarDate


class Activity(RecordMetadata):
    type: UserActivityType | Literal["stage_change"]
    contact_id: PositiveId | None
    contact: ContactSummary | None
    deal_id: PositiveId | None
    deal: RecordSummary | None
    description: str
    occurred_at: Timestamp
    follow_up_date: CalendarDate | None
    follow_up_done: bool
    from_stage: Stage | None
    to_stage: Stage | None


T = TypeVar("T")


class Collection(BaseModel, Generic[T]):
    items: list[T]
    today: CalendarDate


class OrganizationDetail(BaseModel):
    record: Organization
    contacts: list[Contact]
    deals: list[Deal]
    today: CalendarDate


class ContactDetail(BaseModel):
    record: Contact
    deals: list[Deal]
    timeline: list[Activity]
    today: CalendarDate


class DealDetail(BaseModel):
    record: Deal
    timeline: list[Activity]
    today: CalendarDate


class OpenTotals(BaseModel):
    count: int
    value_cents: TotalCents
    expected_revenue_cents: TotalCents


class PipelineColumn(BaseModel):
    stage: Stage
    count: int
    value_cents: TotalCents
    expected_revenue_cents: TotalCents | None
    items: list[Deal]


class Pipeline(BaseModel):
    open_totals: OpenTotals
    columns: list[PipelineColumn]
    today: CalendarDate


class MoveResult(BaseModel):
    deal: Deal
    pipeline: Pipeline
    stage_change_activity_id: PositiveId | None


class ActivityCreate(InputModel):
    type: UserActivityType = "note"
    description: Name
    occurred_at: Timestamp | None = None
    contact_id: PositiveId | None = None
    deal_id: PositiveId | None = None
    follow_up_date: CalendarDate | None = None

    @field_validator("occurred_at")
    @classmethod
    def required_occurrence(cls, value):
        if value is None:
            raise ValueError("Choose when the activity happened.")
        return value


class ActivityUpdate(InputModel):
    type: UserActivityType | None = None
    description: Name | None = None
    occurred_at: Timestamp | None = None
    follow_up_date: CalendarDate | None = None
    follow_up_done: Annotated[bool, Field(strict=True)] | None = None

    @field_validator("type", "description", "occurred_at", "follow_up_done")
    @classmethod
    def required_activity_field(cls, value):
        if value is None:
            raise ValueError("This field is required.")
        return value


class SavedActivity(Activity):
    today: CalendarDate


class DeletionResult(BaseModel):
    id: PositiveId
    deleted_at: Timestamp
    deleted: Literal[True]


class DeleteImpact(BaseModel):
    id: PositiveId
    label: str
    contacts_count: int | None = None
    deals_count: int | None = None
    activities_count: int | None = None
    outstanding_tasks_count: int | None = None
    outstanding: bool | None = None
    type: str | None = None


class DashboardMonth(BaseModel):
    month: str
    won_count: int
    won_revenue_cents: TotalCents


class FunnelEntry(BaseModel):
    stage: Stage
    count: int
    value_cents: TotalCents


class FollowUp(Activity):
    due_status: Literal["overdue", "due_today", "upcoming"]


class Dashboard(BaseModel):
    open_totals: OpenTotals
    months: list[DashboardMonth]
    funnel: list[FunnelEntry]
    follow_ups: list[FollowUp]
    recent_activity: list[Activity]
    today: CalendarDate
