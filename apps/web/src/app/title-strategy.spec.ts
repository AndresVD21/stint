import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { PAGE_TITLE } from './page-title';
import { providePageTitle } from './title-strategy';

@Component({ template: '' })
class Page {}

describe('PageTitleStrategy', () => {
  it("puts the route's title in PAGE_TITLE and in the tab", async () => {
    TestBed.configureTestingModule({
      providers: [
        providePageTitle(),
        provideRouter([
          { path: 'a', title: 'Today · Stint', component: Page },
          { path: 'b', title: 'Reports · Stint', component: Page },
        ]),
      ],
    });
    const router = TestBed.inject(Router);
    const pageTitle = TestBed.inject(PAGE_TITLE);
    const tab = TestBed.inject(Title);

    await router.navigateByUrl('/a');
    expect(pageTitle()).toBe('Today · Stint');
    expect(tab.getTitle()).toBe('Today · Stint');

    // The same page again: whatever else wrote to the tab stays.
    tab.setTitle('something else');
    await router.navigateByUrl('/a#main');
    expect(tab.getTitle()).toBe('something else');

    await router.navigateByUrl('/b');
    expect(pageTitle()).toBe('Reports · Stint');
    expect(tab.getTitle()).toBe('Reports · Stint');
  });
});
