import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { Merchants } from './merchants';

describe('Merchants', () => {
  let component: Merchants;
  let fixture: ComponentFixture<Merchants>;
  let httpTestingController: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Merchants],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(Merchants);
    component = fixture.componentInstance;
    httpTestingController = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    httpTestingController
      .expectOne((request) =>
        request.url === 'http://localhost:5000/api/merchant-applications' &&
        request.params.get('status') === 'pending'
      )
      .flush({
        applications: [],
        total: 0,
        pendingCount: 0,
        page: 1,
        pageSize: 10,
      });
    await fixture.whenStable();
  });

  afterEach(() => {
    httpTestingController.verify();
    vi.restoreAllMocks();
  });

  function makeApplication(
    status: 'pending' | 'approved' | 'rejected' = 'pending'
  ) {
    return {
      id: 21,
      businessName: 'Example Store',
      businessType: 'Retail Shop',
      businessCategory: 'Electronics',
      website: null,
      socialMediaLink: null,
      registrationNumber: null,
      businessDescription: null,
      averageShipmentsPerDay: '1-10',
      averageShipmentsPerMonth: null,
      currentCourierPartner: null,
      shippingCoverage: 'Nationwide',
      shippingCities: null,
      pickupRequired: false,
      pickupAddress: null,
      paymentMethod: 'Both',
      expectedCodVolume: null,
      contactPerson: 'Example Contact',
      email: 'merchant@example.com',
      phone: '03001234567',
      alternatePhone: null,
      businessAddress: '1 Example Street',
      businessCity: 'Example City',
      returnAddress: '2 Example Street',
      returnCity: 'Example City',
      returnArea: 'Central',
      returnContactPerson: 'Example Contact',
      returnContactNumber: '03007654321',
      status,
      submittedAt: '2026-11-30T10:00:00.000Z',
      rejectionReason: null,
    };
  }

  function findButton(label: string): HTMLButtonElement | undefined {
    const buttons = (fixture.nativeElement as HTMLElement).querySelectorAll('button');
    return Array.from(buttons).find(
      (button) => button.textContent?.trim() === label
    );
  }

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('loads details and refreshes the application status after approval', () => {
    const application = makeApplication();
    component.applicationStatusFilter = 'all';
    component.onApplicationFiltersChanged();
    httpTestingController
      .expectOne(
        (request) =>
          request.url === 'http://localhost:5000/api/merchant-applications' &&
          request.params.get('status') === 'all'
      )
      .flush({
        applications: [application],
        total: 1,
        pendingCount: 1,
        page: 1,
        pageSize: 10,
      });
    fixture.detectChanges();

    findButton('View')?.click();
    fixture.detectChanges();
    expect(component.isLoadingApplicationDetails).toBe(true);
    expect(fixture.nativeElement.textContent).toContain(
      'Refreshing application details...'
    );

    httpTestingController
      .expectOne('http://localhost:5000/api/merchant-applications/21')
      .flush({ application });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Example Store');

    findButton('Approve Application')?.click();
    const approveRequest = httpTestingController.expectOne({
      method: 'PATCH',
      url: 'http://localhost:5000/api/merchant-applications/21/approve',
    });
    approveRequest.flush({ message: 'Merchant application approved successfully.' });

    const refreshRequest = httpTestingController.expectOne(
      (request) =>
        request.method === 'GET' &&
        request.url === 'http://localhost:5000/api/merchant-applications' &&
        request.params.get('status') === 'all'
    );
    expect(component.isLoadingApplications).toBe(true);
    refreshRequest.flush({
      applications: [makeApplication('approved')],
      total: 1,
      pendingCount: 0,
      page: 1,
      pageSize: 10,
    });
    fixture.detectChanges();

    expect(component.applications[0]?.status).toBe('approved');
    expect(fixture.nativeElement.textContent).toContain('approved');
    expect(fixture.nativeElement.textContent).toContain(
      'Merchant application approved successfully.'
    );
  });

  it('shows load errors and requires confirmation before rejection', () => {
    component.applicationSearch = 'example';
    component.onApplicationFiltersChanged();
    expect(component.isLoadingApplications).toBe(true);

    httpTestingController
      .expectOne(
        (request) =>
          request.url === 'http://localhost:5000/api/merchant-applications' &&
          request.params.get('search') === 'example'
      )
      .flush(
        { message: 'Application access denied.' },
        { status: 403, statusText: 'Forbidden' }
      );
    fixture.detectChanges();
    expect(component.isLoadingApplications).toBe(false);
    expect(fixture.nativeElement.textContent).toContain(
      'Application access denied.'
    );

    const application = makeApplication();
    const confirmDialog = vi.spyOn(window, 'confirm').mockReturnValue(false);
    component.rejectApplication(application);
    expect(confirmDialog).toHaveBeenCalled();
    httpTestingController.expectNone(
      'http://localhost:5000/api/merchant-applications/21/reject'
    );

    confirmDialog.mockReturnValue(true);
    component.rejectApplication(application);
    httpTestingController
      .expectOne({
        method: 'PATCH',
        url: 'http://localhost:5000/api/merchant-applications/21/reject',
      })
      .flush({ message: 'Merchant application rejected successfully.' });
    httpTestingController
      .expectOne(
        (request) =>
          request.method === 'GET' &&
          request.url === 'http://localhost:5000/api/merchant-applications'
      )
      .flush({
        applications: [],
        total: 0,
        pendingCount: 0,
        page: 1,
        pageSize: 10,
      });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'Merchant application rejected successfully.'
    );
  });
});
