import { By } from '@angular/platform-browser';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { NgForm } from '@angular/forms';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MerchantRegister } from './merchant-register';

describe('MerchantRegister', () => {
  let component: MerchantRegister;
  let fixture: ComponentFixture<MerchantRegister>;
  let httpTestingController: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MerchantRegister],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(MerchantRegister);
    component = fixture.componentInstance;
    httpTestingController = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => httpTestingController.verify());

  function makeFormValid(): NgForm {
    Object.assign(component.form, {
      businessName: 'Example Business',
      businessType: 'Retail Shop',
      businessCategory: 'Electronics',
      averageShipmentsPerDay: '1-10',
      shippingCoverage: 'Nationwide',
      pickupRequired: 'No',
      paymentMethod: 'Both',
      contactPerson: 'Example Contact',
      email: 'merchant@example.com',
      phone: '03001234567',
      businessAddress: '1 Example Street',
      businessCity: 'Example City',
      returnAddress: '2 Example Street',
      returnCity: 'Example City',
      returnArea: 'Central',
      returnContactPerson: 'Example Contact',
      returnContactNumber: '03007654321',
      password: 'valid-password',
    });
    fixture.detectChanges();
    return fixture.debugElement.query(By.directive(NgForm)).injector.get(NgForm);
  }

  it('shows loading and success, then resets the form after submission', () => {
    const form = makeFormValid();
    component.onSubmit(form);
    fixture.detectChanges();

    expect(component.isSubmitting).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Submitting...');

    httpTestingController
      .expectOne('http://localhost:5000/api/merchant-applications')
      .flush({
        message: 'Merchant application submitted successfully.',
        status: 'pending',
      });
    fixture.detectChanges();

    expect(component.isSubmitting).toBe(false);
    expect(component.form.email).toBe('');
    expect(form.pristine).toBe(true);
    expect(fixture.nativeElement.textContent).toContain(
      'Merchant application submitted successfully.'
    );
  });

  it('shows API errors and preserves entered values, and blocks invalid passwords', () => {
    const form = makeFormValid();
    component.form.password = 'short';
    component.onSubmit(form);
    fixture.detectChanges();

    expect(component.errorMessage).toBe(
      'Password must be at least 8 characters long.'
    );
    httpTestingController.expectNone(
      'http://localhost:5000/api/merchant-applications'
    );

    component.form.password = 'valid-password';
    component.onSubmit(form);
    httpTestingController
      .expectOne('http://localhost:5000/api/merchant-applications')
      .flush(
        { message: 'An account with this email already exists.' },
        { status: 409, statusText: 'Conflict' }
      );
    fixture.detectChanges();

    expect(component.errorMessage).toBe(
      'An account with this email already exists.'
    );
    expect(component.form.email).toBe('merchant@example.com');
    expect(component.isSubmitting).toBe(false);
    expect(fixture.nativeElement.textContent).toContain(
      'An account with this email already exists.'
    );
  });
});
