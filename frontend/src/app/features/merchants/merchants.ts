import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { HttpClient, HttpParams } from '@angular/common/http';
import { finalize, Subscription } from 'rxjs';

interface Merchant {
  merchant_id: number;
  name: string;
  contact_person: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  is_active: boolean;
}

interface MerchantApplication {
  id: number;
  businessName: string;
  businessType: string;
  businessCategory: string;
  website: string | null;
  socialMediaLink: string | null;
  registrationNumber: string | null;
  businessDescription: string | null;
  averageShipmentsPerDay: string;
  averageShipmentsPerMonth: string | null;
  currentCourierPartner: string | null;
  shippingCoverage: string;
  shippingCities: string | null;
  pickupRequired: boolean;
  pickupAddress: string | null;
  paymentMethod: string;
  expectedCodVolume: string | null;
  contactPerson: string;
  email: string;
  phone: string;
  alternatePhone: string | null;
  businessAddress: string;
  businessCity: string;
  returnAddress: string;
  returnCity: string;
  returnArea: string;
  returnContactPerson: string;
  returnContactNumber: string;
  status: 'pending' | 'approved' | 'rejected';
  submittedAt: string;
  rejectionReason: string | null;
}

interface MerchantApplicationsResponse {
  applications: MerchantApplication[];
  total: number;
  pendingCount: number;
  page: number;
  pageSize: number;
}

interface MerchantApplicationResponse {
  application: MerchantApplication;
}

@Component({
  selector: 'app-merchants',
  imports: [FormsModule, DatePipe],
  templateUrl: './merchants.html',
  styleUrl: './merchants.css',
})
export class Merchants implements OnInit, OnDestroy {

  merchants: Merchant[] = [
    {
      merchant_id: 1,
      name: 'Tech Store',
      contact_person: 'Ahmed Khan',
      email: 'ahmed@techstore.com',
      phone: '03001234567',
      address: 'Gulberg Main Boulevard',
      city: 'Lahore',
      is_active: true
    },
    {
      merchant_id: 2,
      name: 'Fashion Hub',
      contact_person: 'Usman Ali',
      email: 'usman@fashionhub.com',
      phone: '03007654321',
      address: 'DHA Phase 5',
      city: 'Lahore',
      is_active: true
    },
    {
      merchant_id: 3,
      name: 'Electro World',
      contact_person: 'Hassan Raza',
      email: 'hassan@electroworld.com',
      phone: '03111234567',
      address: 'Blue Area',
      city: 'Islamabad',
      is_active: false
    }
  ];

  applications: MerchantApplication[] = [];

  searchTerm = '';
  statusFilter = 'All';
  applicationSearch = '';
  applicationStatusFilter = 'pending';
  applicationPage = 1;
  readonly applicationPageSize = 10;
  totalApplications = 0;
  totalPendingApplications = 0;
  isLoadingApplications = false;
  isLoadingApplicationDetails = false;
  isReviewingApplication: number | null = null;
  applicationError = '';
  applicationSuccess = '';
  applicationDetailsError = '';
  showForm = false;

  showApplicationDetails = false;
  selectedApplication: MerchantApplication | null = null;

  newMerchant: Merchant = this.getEmptyMerchant();

  private readonly apiUrl = 'http://localhost:5000/api/merchant-applications';
  private applicationsRequest?: Subscription;
  private applicationDetailsRequest?: Subscription;

  constructor(
    private http: HttpClient,
    private changeDetector: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadMerchants();
    this.loadApplications();
  }

  ngOnDestroy(): void {
    this.applicationsRequest?.unsubscribe();
    this.applicationDetailsRequest?.unsubscribe();
  }

  loadMerchants(): void {
    try {
      const saved = localStorage.getItem('admin_merchants');

      if (saved) {
        this.merchants = JSON.parse(saved);
      }
    } catch {
      console.error('Unable to load merchants.');
    }
  }

  loadApplications(): void {
    this.applicationsRequest?.unsubscribe();
    this.isLoadingApplications = true;
    this.applicationError = '';
    const params = new HttpParams()
      .set('page', this.applicationPage)
      .set('pageSize', this.applicationPageSize)
      .set('search', this.applicationSearch.trim())
      .set('status', this.applicationStatusFilter);

    this.applicationsRequest = this.http
      .get<MerchantApplicationsResponse>(this.apiUrl, { params })
      .pipe(
        finalize(() => {
          this.isLoadingApplications = false;
          this.changeDetector.markForCheck();
        })
      )
      .subscribe({
        next: (response) => {
          this.applications = response.applications;
          this.totalApplications = response.total;
          this.totalPendingApplications = response.pendingCount;
          this.applicationError = '';
        },
        error: (error) => {
          this.applications = [];
          this.totalApplications = 0;
          this.totalPendingApplications = 0;
          this.applicationError =
            error.error?.message ||
            'Unable to load merchant applications. Please try again.';
        },
      });
  }

  saveMerchants(): void {
    localStorage.setItem(
      'admin_merchants',
      JSON.stringify(this.merchants)
    );
  }

  get pendingCount(): number {
    return this.totalPendingApplications;
  }

  get applicationPageCount(): number {
    return Math.max(1, Math.ceil(this.totalApplications / this.applicationPageSize));
  }

  onApplicationFiltersChanged(): void {
    this.applicationPage = 1;
    this.loadApplications();
  }

  changeApplicationPage(offset: number): void {
    const nextPage = this.applicationPage + offset;
    if (nextPage < 1 || nextPage > this.applicationPageCount) {
      return;
    }

    this.applicationPage = nextPage;
    this.loadApplications();
  }

  get totalMerchants(): number {
    return this.merchants.length;
  }

  get activeMerchants(): number {
    return this.merchants.filter(m => m.is_active).length;
  }

  get inactiveMerchants(): number {
    return this.merchants.filter(m => !m.is_active).length;
  }

  get filteredMerchants(): Merchant[] {
    return this.merchants.filter(merchant => {
      const search = this.searchTerm.toLowerCase();

      const matchesSearch =
        merchant.name.toLowerCase().includes(search) ||
        merchant.contact_person.toLowerCase().includes(search) ||
        merchant.email.toLowerCase().includes(search) ||
        merchant.city.toLowerCase().includes(search);

      const matchesStatus =
        this.statusFilter === 'All' ||
        (this.statusFilter === 'Active' && merchant.is_active) ||
        (this.statusFilter === 'Inactive' && !merchant.is_active);

      return matchesSearch && matchesStatus;
    });
  }

  viewApplication(application: MerchantApplication): void {
    this.applicationDetailsRequest?.unsubscribe();
    this.selectedApplication = application;
    this.showApplicationDetails = true;
    this.isLoadingApplicationDetails = true;
    this.applicationDetailsError = '';

    this.applicationDetailsRequest = this.http
      .get<MerchantApplicationResponse>(`${this.apiUrl}/${application.id}`)
      .pipe(
        finalize(() => {
          this.isLoadingApplicationDetails = false;
          this.changeDetector.markForCheck();
        })
      )
      .subscribe({
        next: (response) => {
          this.selectedApplication = response.application;
        },
        error: (error) => {
          this.applicationDetailsError =
            error.error?.message ||
            'Unable to refresh application details.';
        },
      });
  }

  closeApplicationDetails(): void {
    this.applicationDetailsRequest?.unsubscribe();
    this.selectedApplication = null;
    this.showApplicationDetails = false;
    this.applicationDetailsError = '';
  }

  approveApplication(application: MerchantApplication): void {
    this.reviewApplication(application, 'approve');
  }

  rejectApplication(application: MerchantApplication): void {
    const confirmed = confirm(
      `Are you sure you want to reject ${application.businessName}?`
    );

    if (!confirmed) {
      return;
    }

    this.reviewApplication(application, 'reject');
  }

  private reviewApplication(
    application: MerchantApplication,
    decision: 'approve' | 'reject'
  ): void {
    if (this.isReviewingApplication !== null) {
      return;
    }

    this.isReviewingApplication = application.id;
    this.applicationError = '';
    this.applicationSuccess = '';

    this.http
      .patch<{ message: string }>(
        `${this.apiUrl}/${application.id}/${decision}`,
        {}
      )
      .pipe(
        finalize(() => {
          this.isReviewingApplication = null;
          this.changeDetector.markForCheck();
        })
      )
      .subscribe({
        next: (response) => {
          this.applicationSuccess = response.message;
          this.closeApplicationDetails();
          this.loadApplications();
        },
        error: (error) => {
          const message =
            error.error?.message ||
            `Unable to ${decision} this application. Please try again.`;
          this.applicationError = message;
          this.applicationDetailsError = message;
        },
      });
  }

  getEmptyMerchant(): Merchant {
    return {
      merchant_id: 0,
      name: '',
      contact_person: '',
      email: '',
      phone: '',
      address: '',
      city: '',
      is_active: true
    };
  }

  openForm(): void {
    this.newMerchant = this.getEmptyMerchant();
    this.showForm = true;
  }

  closeForm(): void {
    this.showForm = false;
  }

  addMerchant(): void {
    if (
      !this.newMerchant.name.trim() ||
      !this.newMerchant.contact_person.trim() ||
      !this.newMerchant.email.trim() ||
      !this.newMerchant.phone.trim() ||
      !this.newMerchant.address.trim() ||
      !this.newMerchant.city.trim()
    ) {
      return;
    }

    const duplicateEmail = this.merchants.some(
      merchant =>
        merchant.email.toLowerCase() ===
        this.newMerchant.email.trim().toLowerCase()
    );

    if (duplicateEmail) {
      alert('This email is already registered.');
      return;
    }

    const merchant: Merchant = {
      ...this.newMerchant,
      merchant_id:
        Math.max(0, ...this.merchants.map(m => m.merchant_id)) + 1
    };

    this.merchants.unshift(merchant);

    this.saveMerchants();
    this.closeForm();
  }

  toggleStatus(merchant: Merchant): void {
    merchant.is_active = !merchant.is_active;
    this.saveMerchants();
  }
}
