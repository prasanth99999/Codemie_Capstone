import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { App } from './app';

describe('To-do list', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('adds, completes and deletes a task', async () => {
    const fixture = TestBed.createComponent(App);
    http.expectOne('/api/todos').flush([]);
    fixture.detectChanges();
    await fixture.whenStable();

    const input = fixture.nativeElement.querySelector('#task-title') as HTMLInputElement;
    input.value = 'Buy milk';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    const add = http.expectOne('/api/todos');
    expect(add.request.body).toEqual({ title: 'Buy milk' });
    add.flush({ id: 1, title: 'Buy milk', completed: false });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('1 remaining');

    (fixture.nativeElement.querySelector('input[type=checkbox]') as HTMLInputElement).click();
    const update = http.expectOne('/api/todos/1');
    expect(update.request.body).toEqual({ completed: true });
    update.flush({ id: 1, title: 'Buy milk', completed: true });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('0 remaining');

    (fixture.nativeElement.querySelector('.delete') as HTMLButtonElement).click();
    http.expectOne('/api/todos/1').flush(null);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('All clear!');
  });

  it('shows a load error and retries', () => {
    const fixture = TestBed.createComponent(App);
    http.expectOne('/api/todos').flush('Unavailable', { status: 503, statusText: 'Unavailable' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain('Could not load');
    (fixture.nativeElement.querySelector('.retry') as HTMLButtonElement).click();
    http.expectOne('/api/todos').flush([]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('All clear!');
  });
});
