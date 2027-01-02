# household-save-the-date-invites Specification

## Purpose
Provide household-specific public save-the-date invites that recognize invited guests by a short invite code stored in a browser cookie, show the wedding details, and collect updated household mailing/contact information without exposing RSVP or dashboard-only fields.

## Requirements
### Requirement: Dashboard can generate household-specific invite links
The system SHALL allow a dashboard user with permission to send guest invitations to generate a save-the-date invite link for a household that belongs to the active wedding. The link SHALL contain a short random invite code stored on the household with an expiry one year after generation.

#### Scenario: Link is generated for an allowed household
- **WHEN** a permitted dashboard user requests an invite link for a household in their active wedding
- **THEN** the system stores a new unique invite code on that household, expiring in one year
- **AND** returns a public URL in the form `/w/{websiteSubUrl}/save-the-date/{code}`

#### Scenario: Generating a new link replaces the previous one
- **WHEN** a dashboard user generates an invite link for a household that already has one
- **THEN** the system replaces the household's invite code and expiry
- **AND** the previous link and any browser cookie holding the previous code stop working

#### Scenario: Link generation rejects households outside the active wedding
- **WHEN** a dashboard user requests an invite link for a household that does not belong to their active wedding
- **THEN** the system rejects the request and does not return an invite link

#### Scenario: Link generation requires permission to send invitations
- **WHEN** a dashboard user without permission to send guest invitations requests an invite link
- **THEN** the system rejects the request and does not return an invite link

#### Scenario: Link generation requires a wedding website
- **WHEN** a dashboard user requests an invite link and the wedding has no website
- **THEN** the system rejects the request and does not return an invite link

---

### Requirement: Invite code recognizes each browser until the code expires
The system SHALL validate invite codes against the stored household code and expiry, and store the code in a browser cookie that lasts until the code expires.

#### Scenario: Valid invite code sets browser cookie
- **WHEN** a guest opens `/w/{websiteSubUrl}/save-the-date/{code}` with a valid code for that website
- **THEN** the system sets an HTTP-only household invite cookie, scoped to `/w/{websiteSubUrl}`, that expires when the code expires
- **AND** redirects the guest to `/w/{websiteSubUrl}/save-the-date`

#### Scenario: Invite link can be opened in multiple browsers
- **WHEN** the same valid invite link is opened in a second browser before the code expires
- **THEN** the system sets a household invite cookie for that browser too

#### Scenario: Unknown code is rejected
- **WHEN** a guest opens an invite URL with a code that does not match any household
- **THEN** the system redirects to the save-the-date page without setting a household invite cookie

#### Scenario: Expired code is rejected
- **WHEN** a guest opens an invite URL with an expired code
- **THEN** the system redirects to the save-the-date page without setting a household invite cookie

---

### Requirement: Save-the-date page displays household and wedding information
The system SHALL show a recognized household a guest-facing save-the-date page whose date and location come from the wedding's events, styled with the website's selected template.

#### Scenario: Recognized household sees save-the-date details
- **WHEN** a guest with a valid household invite cookie opens `/w/{websiteSubUrl}/save-the-date`
- **THEN** the page displays the couple's first names from the wedding record, in the order the couple chose
- **AND** displays the names of the household's guests, excluding tag-alongs
- **AND** displays the event date, or the range from the first to the last dated event when they differ
- **AND** displays the venue of the wedding event

#### Scenario: Wedding event is selected
- **WHEN** the system needs the wedding event
- **THEN** it uses the event the couple marked as the wedding event
- **AND** otherwise uses the only event, or the first event whose exact name identifies a wedding, such as "Wedding Day" or "Ceremony"
- **AND** selects no event when there are several and none match

#### Scenario: Missing date or location is shown as to be announced
- **WHEN** the wedding has no dated events, or there is no wedding event with a venue
- **THEN** the page displays a "to be announced" label in place of the missing detail

#### Scenario: Couple's custom copy is shown when enabled
- **WHEN** the website's Save the Date section is enabled with valid content
- **THEN** the page uses the couple's copy from that section
- **AND** uses default copy when the section is disabled or its content is invalid

#### Scenario: Unrecognized visitor cannot view household details
- **WHEN** a visitor without a valid household invite cookie opens `/w/{websiteSubUrl}/save-the-date`
- **THEN** the system shows an invalid invite message instead of household details

#### Scenario: Link previews show public wedding details only
- **WHEN** a link preview service without an invite cookie loads the save-the-date page for an existing website
- **THEN** the page metadata includes the couple's first names, plus the date and venue of the wedding event, when set
- **AND** does not include household details
- **AND** tells search engines not to index the page

---

### Requirement: Household can update mailing and member contact details
The system SHALL let a recognized household update its own mailing address and its existing members' names, email addresses, and phone numbers.

#### Scenario: Household updates its own details
- **WHEN** a guest with a valid household invite cookie submits updated address and member contact details for that household
- **THEN** the system saves those changes to the matching household and guests in one transaction
- **AND** returns the guest to the save-the-date page with confirmation

#### Scenario: Form is prefilled for the household
- **WHEN** a guest with a valid household invite cookie opens `/w/{websiteSubUrl}/save-the-date/update`
- **THEN** the form is populated with the current household address and existing household member details, including tag-alongs

#### Scenario: Invalid member details are rejected
- **WHEN** a guest submits a member without a first name or with an invalid email address
- **THEN** the system saves nothing and returns the guest to the form with a validation message

#### Scenario: Duplicate email addresses are rejected
- **WHEN** a guest submits the same email address for two members, or one already used by another guest in the wedding
- **THEN** the system saves nothing and returns the guest to the form with a validation message

#### Scenario: Updates cannot include guests outside the household
- **WHEN** a guest submits an update payload containing a guest ID outside the recognized household
- **THEN** the system rejects the whole update and does not modify any guest

#### Scenario: Public flow does not create or delete guests
- **WHEN** a guest submits household details through the invite form
- **THEN** the system only updates the household and existing guests represented by the invite code

---

### Requirement: Invite access is scoped to website and household
The system SHALL restrict public invite access by invite code, code expiry, website sub URL, wedding ID, and household ID.

#### Scenario: Code for a different website is rejected
- **WHEN** a guest opens an invite code on a website sub URL that does not match the household's wedding
- **THEN** the system rejects the invite and does not expose household details

#### Scenario: Dashboard-only fields are not editable
- **WHEN** a guest submits details through the invite update form
- **THEN** RSVP statuses, invitations, tags, notes, gifts, and dashboard-only fields are not editable through that public flow

---

### Requirement: Invite cookie is recognized across the wedding website
The system SHALL use a valid household invite cookie to recognize the household on the other public pages of the same wedding website.

#### Scenario: Recognized household skips the website password
- **WHEN** a guest with a valid household invite cookie opens a password-protected website for the same wedding
- **THEN** the system shows the website without asking for the password

#### Scenario: Recognized household skips the RSVP name search
- **WHEN** a guest with a valid household invite cookie opens the RSVP page while RSVPs are enabled
- **THEN** the RSVP flow starts with that household already selected

---

### Requirement: Save-the-date pages do not collect RSVPs
The system SHALL use the save-the-date pages only for presentation and contact detail collection. RSVPs are collected on the separate RSVP page.

#### Scenario: Save-the-date pages omit RSVP controls
- **WHEN** a recognized household views the save-the-date page or update form
- **THEN** those pages do not present RSVP accept or decline controls

#### Scenario: Save-the-date page links to the RSVP page
- **WHEN** a recognized household views the save-the-date page and the website accepts RSVPs
- **THEN** the page links to the separate RSVP page
- **AND** shows no RSVP link when the website does not accept RSVPs
