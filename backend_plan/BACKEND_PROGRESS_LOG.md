
## [2025-11-28] Version 2.3 - Stats, Uploads & Compare
**Goal**: Fix Stats API, Add Image Upload, Improve Compare persistence, and enhance UI.

### Expected Changes
- [x] **Fix Stats**: Wrap `psutil` in try-except or ensure installation.
- [x] **Image Upload**: `POST /api/v1/uploads/images` (Local storage).
- [x] **Compare Persistence**: `GET/PUT /api/v1/users/compare-list`.
- [x] **Dark Mode**: Audit and fix styles.

### Test Plan
- [x] Verify `/admin/stats` returns data.
- [x] Upload image to a device and verify display.
- [x] Add devices to compare, login/logout, verify list persists.

## [2025-11-28] Version 2.4 - Compare Collection & SweetAlert
**Goal**: Refactor Compare persistence to use a dedicated collection and apply SweetAlert to Auth pages.

### Expected Changes
- [ ] Create `app/models/comparison.py` (Comparison Schema).
- [ ] Create `app/routers/comparisons.py` (CRUD for Comparisons).
- [ ] Modify `app/main.py` to include `comparisons` router.

### Test Plan
- [ ] Verify `PUT /api/v1/comparisons` saves data to `comparisons` collection.
- [ ] Verify `GET /api/v1/comparisons` retrieves the list.
