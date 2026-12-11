/** Scene plugin copy: tool rows, panel, weather dock, chart labels. */
export const NS = 'scene'

/** Locale keys owned by the agricultural scene plugin. */
export type SceneKey =
  | 'analysis.loading' | 'analysis.unavailable' | 'analysis.csv' | 'analysis.png'
  | 'analysis.chart' | 'analysis.table' | 'analysis.map' | 'analysis.locate' | 'analysis.missing'
  | 'analysis.empty' | 'analysis.pages' | 'analysis.previous' | 'analysis.next' | 'analysis.sources'
  | 'delivery.word' | 'delivery.pdf' | 'delivery.busy' | 'delivery.failed' | 'delivery.retry'
  | 'delivery.previewUnavailable' | 'delivery.latest' | 'delivery.preview' | 'delivery.review' | 'delivery.unavailable' | 'delivery.workbench'

  | 'plot.location' | 'plot.area' | 'plot.mu' | 'plot.crop' | 'plot.station' | 'plot.enterprise' | 'plot.search' | 'plot.noMatches'
  | 'plot.stationAction' | 'plot.forecastAction' | 'plot.riskAction'
  | 'plot.stationPrompt' | 'plot.forecastPrompt' | 'plot.riskPrompt'
  | 'case.loading' | 'case.failed' | 'case.unavailable' | 'case.searchTitle' | 'case.mock' | 'case.empty'
  | 'case.matches' | 'case.noFilters' | 'case.missing' | 'case.noneRecorded' | 'case.viewEvidence'
  | 'case.source' | 'case.fullText' | 'case.period' | 'case.parents' | 'case.unknown' | 'case.impact'
  | 'case.stagePollination' | 'case.stageSeedling' | 'case.stageFilling' | 'case.stageMaturity'
  | 'case.hazardHeat' | 'case.hazardCold' | 'case.hazardWindRain'
  | 'case.weather' | 'case.maximum' | 'case.minimum' | 'case.duration' | 'case.soil' | 'case.wind' | 'case.rain' | 'case.classification'
  | 'case.recommended' | 'case.executed' | 'case.outcome' | 'case.limitations'
  | 'row.title'
  | 'row.weatherTitle'
  | 'row.unknown'
  | 'panel.title'
  | 'panel.guideDescription'
  | 'panel.leafletMissing'
  | 'panel.status'
  | 'panel.idle'
  | 'panel.weatherTitle'
  | 'panel.noData'
  | 'panel.offline'
  | 'panel.close'
  | 'panel.expand'
  | 'panel.reopenChart'
  | 'panel.analyze'
  | 'panel.analyzing'
  | 'panel.analyzeFailed'
  | 'panel.analyzePrompt'
  | 'panel.metricSeparator'
  | 'panel.noteLabel'
  | 'panel.simulatedData'
  | 'panel.ruleVersion'
  | 'panel.observedAt'
  | 'panel.snapshotAt'
  | 'panel.observationRange'
  | 'panel.queryRange'
  | 'panel.forecastIssuedAt'
  | 'panel.visibleMetrics'
  | 'panel.riskSummary'
  | 'panel.noRisk'
  | 'panel.threshold'
  | 'panel.maximum'
  | 'panel.minimum'
  | 'panel.triggeredAt'
  | 'panel.demoDisclaimer'
  | 'panel.dataReady'
  | 'panel.stateUpdating'
  | 'panel.stateUpdateFailed'
  | 'panel.reportTitle'
  | 'panel.reportMock'
  | 'panel.reportReview'
  | 'panel.reportIssuedAt'
  | 'panel.reportWindow'
  | 'panel.reportSources'
  | 'panel.reportInvalid'
  | 'panel.stationLegend'
  | 'status.normal'
  | 'status.warning'
  | 'status.danger'
  | 'status.offline'
  | 'status.no_data'
  | 'baseMap.label'
  | 'baseMap.satellite'
  | 'baseMap.street'
  | 'baseMap.dark'
  | 'baseMap.terrain'
  | 'metric.temperature'
  | 'metric.humidity'
  | 'metric.windSpeed'
  | 'metric.precipitation'
  | 'metric.soilMoisture'
  | 'table.station'
  | 'table.type'
  | 'table.current'
  | 'table.threshold'
  | 'table.time'
  | 'workbench.navTitle'
  | 'risk.pending'
  | 'grid.coordinates'
  | 'workbench.mapDetails'
  | 'workbench.pageTitle'
  | 'workbench.pageSubtitle'
  | 'workbench.modeObservations'
  | 'workbench.modeForecast'
  | 'workbench.modeComparison'
  | 'workbench.modeKnowledge'
  | 'knowledge.navTitle'
  | 'knowledge.pageTitle'
  | 'knowledge.pageSubtitle'
  | 'knowledge.unavailable'
  | 'knowledge.upload'
  | 'knowledge.purgeExpired'
  | 'knowledge.purging'
  | 'knowledge.purgeResult'
  | 'knowledge.refresh'
  | 'knowledge.kpiTotal'
  | 'knowledge.kpiSearchable'
  | 'knowledge.kpiPendingReview'
  | 'knowledge.kpiProcessing'
  | 'knowledge.kpiDisabledExpired'
  | 'knowledge.kpiActiveVectors'
  | 'knowledge.searchPlaceholder'
  | 'knowledge.filterCategoryAll'
  | 'knowledge.filterReviewAll'
  | 'knowledge.filterLifecycleAll'
  | 'knowledge.filterExpiredOnly'
  | 'knowledge.catMaterial'
  | 'knowledge.catRule'
  | 'knowledge.catGrowthAdvice'
  | 'knowledge.catCase'
  | 'knowledge.catExpertExp'
  | 'knowledge.catTemplate'
  | 'knowledge.catIndicator'
  | 'knowledge.statusSearchable'
  | 'knowledge.statusPendingReview'
  | 'knowledge.statusApproved'
  | 'knowledge.statusRejected'
  | 'knowledge.statusDisabled'
  | 'knowledge.statusDeleted'
  | 'knowledge.statusExpired'
  | 'knowledge.statusQueued'
  | 'knowledge.statusParsing'
  | 'knowledge.statusChunking'
  | 'knowledge.statusEmbedding'
  | 'knowledge.statusCompleted'
  | 'knowledge.statusFailed'
  | 'knowledge.emptyDocs'
  | 'knowledge.selectDocHint'
  | 'knowledge.tabOverview'
  | 'knowledge.tabChunks'
  | 'knowledge.tabRetrieve'
  | 'knowledge.chunksCount'
  | 'knowledge.vectorsCount'
  | 'knowledge.pipelineTitle'
  | 'knowledge.pipelineProgress'
  | 'knowledge.pipelineWarnings'
  | 'knowledge.pipelineReprocess'
  | 'knowledge.pipelineReprocessing'
  | 'knowledge.chunkSizeLabel'
  | 'knowledge.chunkOverlapLabel'
  | 'knowledge.reviewTitle'
  | 'knowledge.reviewCommentPlaceholder'
  | 'knowledge.reviewApprove'
  | 'knowledge.reviewReject'
  | 'knowledge.reviewLogsTitle'
  | 'knowledge.reviewLogsEmpty'
  | 'knowledge.actionDisable'
  | 'knowledge.actionSoftDelete'
  | 'knowledge.disableModalTitle'
  | 'knowledge.disableModalDesc'
  | 'knowledge.disableReasonPlaceholder'
  | 'knowledge.disableConfirm'
  | 'knowledge.cancel'
  | 'knowledge.metaTitle'
  | 'knowledge.metaSourceOrg'
  | 'knowledge.metaValidFrom'
  | 'knowledge.metaValidTo'
  | 'knowledge.metaSave'
  | 'knowledge.metaSaving'
  | 'knowledge.metaSaved'
  | 'knowledge.uploadModalTitle'
  | 'knowledge.uploadFileLabel'
  | 'knowledge.uploadFileHint'
  | 'knowledge.uploadTitleLabel'
  | 'knowledge.uploadCategoryLabel'
  | 'knowledge.uploadSourceOrgLabel'
  | 'knowledge.uploadGrowthLabel'
  | 'knowledge.uploadHazardLabel'
  | 'knowledge.uploadSubmit'
  | 'knowledge.uploadSubmitting'
  | 'knowledge.uploadFileRequired'
  | 'knowledge.uploadFileTooLarge'
  | 'knowledge.chunksLevelChild'
  | 'knowledge.chunksLevelParent'
  | 'knowledge.chunksTypeTable'
  | 'knowledge.chunksTypeText'
  | 'knowledge.chunksTypeParent'
  | 'knowledge.chunksVectorReady'
  | 'knowledge.chunksVectorCleared'
  | 'knowledge.chunksEmpty'
  | 'knowledge.chunksPageInfo'
  | 'knowledge.chunksPrev'
  | 'knowledge.chunksNext'
  | 'knowledge.chunksPageLabel'
  | 'knowledge.retrieveTitle'
  | 'knowledge.retrievePlaceholder'
  | 'knowledge.retrieveAction'
  | 'knowledge.retrieveRunning'
  | 'knowledge.retrieveEmpty'
  | 'knowledge.retrieveSummary'
  | 'knowledge.retrieveShowParent'
  | 'knowledge.retrieveHideParent'
  | 'knowledge.retrieveParentLabel'
  | 'knowledge.retrieveRelatedCondition'
  | 'knowledge.retrieveRelatedTable'
  | 'knowledge.importedNoReprocess'
  | 'knowledge.loadFailed'
  | 'knowledge.actionFailed'
  | 'knowledge.stageDuration'
  | 'knowledge.stageChunkStats'
  | 'knowledge.stageVectorStats'
  | 'knowledge.retrieveTopK'
  | 'knowledge.retrieveDenseScore'
  | 'knowledge.retrieveSparseScore'
  | 'knowledge.retrieveFinalScore'
  | 'knowledge.filterQuickAll'
  | 'knowledge.filterQuickActive'
  | 'knowledge.filterQuickPending'
  | 'knowledge.filterQuickInactive'
  | 'knowledge.docParagraphSummary'
  | 'knowledge.uploadAdvancedToggle'
  | 'knowledge.pipelineToggleShow'
  | 'knowledge.pipelineToggleHide'
  | 'knowledge.retrieveMatchPct'
  | 'knowledge.actionApproveLog'
  | 'knowledge.actionRejectLog'
  | 'knowledge.actionDisableLog'
  | 'knowledge.actionRestoreLog'
  | 'knowledge.actionPurgeLog'
  | 'knowledge.filterQuickDisabled'
  | 'knowledge.filterQuickExpired'
  | 'knowledge.tabIndexes'
  | 'knowledge.actionRestore'
  | 'knowledge.authoritativeBadge'
  | 'knowledge.validUntil'
  | 'knowledge.validityWindow'
  | 'knowledge.validityPermanent'
  | 'knowledge.duplicateNotice'
  | 'knowledge.disabledInfo'
  | 'knowledge.metaAuthorityNote'
  | 'knowledge.metaAuthoritative'
  | 'knowledge.metaAreaScope'
  | 'knowledge.metaGrowthScope'
  | 'knowledge.metaHazardType'
  | 'knowledge.metaFileSize'
  | 'knowledge.metaCreatedBy'
  | 'knowledge.metaIndexVersion'
  | 'knowledge.jobHistoryTitle'
  | 'knowledge.retrieveFilterStages'
  | 'knowledge.retrieveFilterHazards'
  | 'knowledge.retrieveFilterRegions'
  | 'knowledge.retrieveFilterIndexVersion'
  | 'knowledge.indexTitle'
  | 'knowledge.indexActiveLabel'
  | 'knowledge.indexLoading'
  | 'knowledge.indexEmpty'
  | 'knowledge.indexRebuild'
  | 'knowledge.indexRebuilding'
  | 'knowledge.indexTargetVersion'
  | 'knowledge.indexNotes'
  | 'knowledge.indexVersionRequired'
  | 'knowledge.indexRebuildOk'
  | 'knowledge.indexActivate'
  | 'knowledge.indexActivating'
  | 'knowledge.indexActivateOk'
  | 'knowledge.indexRollback'
  | 'knowledge.indexRollbackOk'
  | 'knowledge.indexCanaryOpen'
  | 'knowledge.indexCanaryRun'
  | 'knowledge.indexCanaryRunning'
  | 'knowledge.indexCanaryQueries'
  | 'knowledge.indexCanaryRequired'
  | 'knowledge.indexCanarySummary'
  | 'knowledge.indexStatusActive'
  | 'knowledge.indexStatusCanary'
  | 'knowledge.indexStatusBuilding'
  | 'knowledge.indexStatusArchived'
  | 'knowledge.indexStatusRolledBack'
  | 'knowledge.indexStatusFailed'
  | 'knowledge.indexStats'
  | 'knowledge.indexParent'
  | 'knowledge.indexQuota'
  | 'workbench.refresh'
  | 'workbench.exportCsv'
  | 'workbench.retry'
  | 'workbench.loading'
  | 'workbench.loadFailed'
  | 'workbench.queryFailed'
  | 'workbench.kpiOnline'
  | 'workbench.kpiOffline'
  | 'workbench.kpiAlerts'
  | 'workbench.kpiPlots'
  | 'workbench.kpiSnapshot'
  | 'workbench.searchStations'
  | 'workbench.searchPlots'
  | 'workbench.filterAll'
  | 'workbench.filterOnline'
  | 'workbench.filterAlert'
  | 'workbench.filterOffline'
  | 'workbench.emptyStations'
  | 'workbench.emptyPlots'
  | 'workbench.windowLabel'
  | 'workbench.window24h'
  | 'workbench.window48h'
  | 'workbench.window72h'
  | 'workbench.window7d'
  | 'workbench.layoutOverlay'
  | 'workbench.layoutSplit'
  | 'workbench.compareHint'
  | 'workbench.compareSelected'
  | 'workbench.statsMax'
  | 'workbench.statsMin'
  | 'workbench.statsRainSum'
  | 'workbench.statsCompleteness'
  | 'workbench.statsComplete'
  | 'workbench.statsIncomplete'
  | 'workbench.growthStage'
  | 'workbench.forecastRun'
  | 'workbench.validRange'
  | 'workbench.riskAuto'
  | 'workbench.riskHeat'
  | 'workbench.riskCold'
  | 'workbench.riskWindRain'
  | 'workbench.riskPlannedRain'
  | 'workbench.riskPlannedHeavyRain'
  | 'workbench.riskPlannedDrought'
  | 'workbench.riskPlannedTag'
  | 'workbench.riskLevelHigh'
  | 'workbench.riskLevelModerate'
  | 'workbench.riskLevelLow'
  | 'workbench.riskRunAction'
  | 'workbench.riskAssessing'
  | 'workbench.riskRuleIds'
  | 'workbench.riskAuthority'
  | 'workbench.riskDuration'
  | 'workbench.riskWindow'
  | 'workbench.matchedValue'
  | 'workbench.windowMetrics'
  | 'workbench.riskHoursUnit'
  | 'workbench.riskEvidence'
  | 'workbench.riskChartTitle'
  | 'workbench.riskTraceId'
  | 'workbench.riskThresholdHeading'
  | 'workbench.handoffReport'
  | 'workbench.handoffPrompt'
  | 'workbench.realData'
  | 'workbench.datasetVersion'
  | 'workbench.noReadings'
  | 'workbench.csvTime'
  | 'workbench.csvStation'
  | 'workbench.csvQuality'
  | 'workbench.csvStatus'
  | 'workbench.csvLeadHours'
  | 'workbench.warningsTitle'
  | 'workbench.warningOfficial'
  | 'workbench.warningDemo'
  | 'workbench.forecastSourceLabel'
  | 'workbench.forecastSourceGrid'
  | 'workbench.forecastSourceMock'
  | 'workbench.forecastStep'
  | 'workbench.productRuns'
  | 'workbench.precipitationProduct'
  | 'workbench.missingProducts'
  | 'workbench.windowCustom'
  | 'workbench.customStart'
  | 'workbench.customEnd'
  | 'workbench.applyCustomRange'
  | 'workbench.freshnessDelayed'
  | 'workbench.freshnessExpired'
  | 'workbench.stationRelationPending'
  | 'workbench.stationRelationConfirmed'
  | 'workbench.stationRelationConfirmAction'
  | 'workbench.unassignedTown'
  | 'workbench.forecastThresholdNote'
  | 'situation.warnings'
  | 'situation.highRiskBases'
  | 'situation.pendingReview'
  | 'situation.liveStations'
  | 'layer.controls'
  | 'layer.stations'
  | 'layer.parcels'
  | 'layer.grid'
  | 'layer.observationGrid'
  | 'grid.observationUnavailable'
  | 'grid.forecastUnavailable'
  | 'layer.gridTem'
  | 'layer.gridTemMax'
  | 'layer.gridTemMin'
  | 'layer.gridPre'
  | 'layer.gridPre12'
  | 'layer.gridWin'
  | 'layer.gridRhu'
  | 'layer.gridVis'
  | 'layer.gridValues'
  | 'layer.windField'
  | 'layer.clipNingxia'
  | 'layer.clipWuzhong'
  | 'layer.risk'
  | 'layer.riskHigh'
  | 'layer.riskModerate'
  | 'layer.riskLow'
  | 'layer.riskPending'
  | 'layer.warnings'
  | 'warnings.title'
  | 'warnings.empty'
  | 'warnings.official'
  | 'warnings.demo'
  | 'grid.obsHint'
  | 'grid.resetFilter'
  | 'timeline.label'
  | 'timeline.previous'
  | 'timeline.next'
  | 'timeline.play'
  | 'timeline.pause'
  | 'timeline.observation'
  | 'timeline.forecast'
  | 'timeline.empty'
  | 'card.riskTitle'
  | 'card.mapTitle'
  | 'card.loadingImage'
  | 'card.imageError'
  | 'card.downloadPng'
  | 'card.switchEnterprise'
  | 'card.switchOfficial'
  | 'card.draftWithMap'
  | 'card.draftWithMapPrompt'
  | 'card.conflictBadge'
  | 'card.missingDataBadge'
  | 'card.viewAnchor'
  | 'card.anchorTitle'
  | 'card.anchorVerified'
  | 'card.anchorLoading'
  | 'card.anchorFailed'
  | 'card.escalateManual'
  | 'card.escalatedReceipt'
  | 'card.feedbackHelpful'
  | 'card.feedbackInaccurate'
  | 'card.feedbackDone'
  | 'products.navTitle'
  | 'products.pageTitle'
  | 'products.pageSubtitle'
  | 'products.filterStatus'
  | 'products.versionNumber'
  | 'products.statusAll'
  | 'products.statusDraft'
  | 'products.statusPending'
  | 'products.statusReturned'
  | 'products.statusApproved'
  | 'products.statusPublished'
  | 'products.statusVoided'
  | 'products.empty'
  | 'products.selectHint'
  | 'products.colFacts'
  | 'products.colKnowledge'
  | 'products.colContent'
  | 'products.noCitations'
  | 'products.diffTitle'
  | 'products.commentPlaceholder'
  | 'products.saveDraft'
  | 'products.submitReview'
  | 'products.returnDraft'
  | 'products.approve'
  | 'products.publish'
  | 'products.void'
  | 'products.exportDocx'
  | 'products.exportPdf'
  | 'products.loadFailed'
  | 'products.actionFailed'
  | 'delivery.openProduct'
  | 'card.draftWithRisk'
  | 'card.draftWithRiskPrompt'
  | 'card.draftFailed'
  | 'products.loading'
  | 'products.loadingDetail'
  | 'products.detailFailed'
  | 'products.mapFailed'
  | 'products.mapCaption'
  | 'products.unknown'
  | 'products.noFacts'
  | 'products.factUnavailable'
  | 'products.factOutcome'
  | 'products.factPlot'
  | 'products.factMaxTemp'
  | 'products.factWindow'
  | 'products.factStage'
  | 'products.factRun'
  | 'products.factMissing'
  | 'products.factConflict'
  | 'products.factDemo'
  | 'products.factUnassessed'
  | 'products.riskCritical'
  | 'products.riskNone'
  | 'products.riskConfirmed'
  | 'products.riskOverridden'
  | 'products.riskRejected'
  | 'products.saveBeforeReview'
  | 'products.beforeEdit'
  | 'products.afterEdit'
  | 'gov.tabKnowledge'
  | 'gov.tabArchive'
  | 'gov.tabRules'
  | 'gov.tabTemplates'
  | 'gov.excelTemplate'
  | 'gov.excelExport'
  | 'gov.excelImport'
  | 'gov.importOk'
  | 'gov.importBlocked'
  | 'gov.loadFailed'
  | 'gov.colPlot'
  | 'gov.colVariety'
  | 'gov.colParents'
  | 'gov.colSowing'
  | 'gov.colStage'
  | 'gov.ruleEnable'
  | 'gov.ruleDisable'
  | 'gov.ruleReplay'
  | 'gov.replayResult'
  | 'gov.tplRequired'
  | 'gov.paramDemonstration'
  | 'gov.paramVerified'
  | 'gov.applicableStages'
  | 'gov.viewThresholds'
  | 'gov.replaySource'
  | 'gov.loadSequence'
  | 'gov.sequenceRows'
  | 'gov.sequenceRange'
  | 'gov.editSequence'
  | 'gov.replayNeedsSequence'
  | 'gov.sequenceInvalid'
  | 'gov.replayStatusTriggered'
  | 'gov.replayStatusNotTriggered'
  | 'gov.replayStatusInsufficient'
  | 'gov.actionFailed'
  | 'gov.stationLabel'
  | 'gov.ruleVersion'
  | 'gov.editRule'
  | 'gov.editConditions'
  | 'gov.paramStatus'
  | 'gov.riskLevel'
  | 'gov.compareReplay'
  | 'gov.saveRule'
  | 'gov.cancelEdit'
  | 'gov.beforeEdit'
  | 'gov.afterEdit'
  | 'gov.conditionsInvalid'
  | 'gov.saveFailed'
  | 'gov.paramDemoOption'
  | 'gov.paramVerifiedOption'
  | 'gov.ruleFilterHazardAll'
  | 'gov.ruleFilterStatusAll'
  | 'gov.ruleFilterEnabled'
  | 'gov.ruleFilterDisabled'
  | 'gov.ruleEmpty'
  | 'gov.hazardHeatStress'
  | 'gov.hazardContinuousRain'
  | 'gov.hazardHighWind'
  | 'gov.hazardHeavyRain'
  | 'gov.hazardDrought'
  | 'gov.hazardEarlyFrost'
  | 'gov.ruleAdd'
  | 'gov.ruleCreateTitle'
  | 'gov.ruleCreated'
  | 'gov.ruleSaved'
  | 'gov.ruleNameRequired'
  | 'gov.ruleNameLabel'
  | 'gov.ruleIdOptional'
  | 'gov.ruleHazardLabel'
  | 'gov.rulePriority'
  | 'gov.rulePriorityLabel'
  | 'gov.ruleRecommendations'
  | 'gov.ruleRecommendationsLabel'
  | 'gov.ruleReviewStatus'
  | 'gov.ruleThresholdSource'
  | 'gov.dslModeType'
  | 'gov.dslTypeConsecutiveHours'
  | 'gov.dslTypeWindowMax'
  | 'gov.dslTypeWindowMin'
  | 'gov.dslTypeWindowSum'
  | 'gov.dslTypeWindowMean'
  | 'gov.dslTypeConsecutiveDays'
  | 'gov.dslFieldLabel'
  | 'gov.dslOperatorLabel'
  | 'gov.dslValueLabel'
  | 'gov.dslMinHoursLabel'
  | 'gov.dslMaxGapHoursLabel'
  | 'gov.dslWindowHoursLabel'
  | 'gov.dslAggLabel'
  | 'gov.dslAggSum'
  | 'gov.dslAggMax'
  | 'gov.dslAggMin'
  | 'gov.dslAggMean'
  | 'gov.dslMinDaysLabel'
  | 'gov.dslMinHoursPerDayLabel'
  | 'gov.dslCompositeHint'
  | 'gov.dslTypeSameHourAll'
  | 'gov.dslTypeAllOf'
  | 'gov.dslTypeAnyOf'
  | 'gov.dslAddCondition'
  | 'gov.dslRemoveCondition'
  | 'gov.dslAdvancedJson'
  | 'workbench.meanHumidity'
  | 'gov.dslMinCoverageHoursLabel'
  | 'workbench.missingElements'
  | 'workbench.peakWind'
  | 'workbench.peakRain'
  | 'workbench.totalRain'
  | 'workbench.meanMoisture'
  | 'workbench.lowTemperature'
  | 'workbench.highTemperature'
  | 'workbench.stageMissing'
  | 'workbench.riskPendingData'
  | 'workbench.noRiskTriggered'
  | 'workbench.actionHeat'
  | 'workbench.actionRain'
  | 'workbench.actionWind'
  | 'workbench.actionDrought'
  | 'workbench.actionFrost'
  | 'workbench.actionReview'
  | 'workbench.riskConflict'
  | 'workbench.riskBasis'
  | 'workbench.assessmentId'
  | 'workbench.sixRiskHandoffPrompt'
  | 'archive.pageTitle'
  | 'archive.pageSubtitle'
  | 'archive.navTitle'
  | 'archive.onlyPending'
  | 'archive.stationPending'
  | 'archive.stationMissing'
  | 'archive.stageMissing'
  | 'archive.viewRisk'
  | 'archive.searchStation'
  | 'archive.stationUnselected'
  | 'archive.unknownStation'
  | 'gov.replaySourceSummary'
  | 'gov.sequenceLoading'
  | 'gov.sequenceTime'
  | 'gov.sequenceQuality'
  | 'gov.opAtLeast'
  | 'gov.opAbove'
  | 'gov.opAtMost'
  | 'gov.opBelow'
  | 'sourcePanel.title'
  | 'sourcePanel.empty'
  | 'sourcePanel.openCitationTitle'
  | 'sourcePanel.sourceOrg'
  | 'sourcePanel.sectionPath'
  | 'sourcePanel.chunkId'
  | 'sourcePanel.authoritative'
  | 'sourcePanel.unverified'
  | 'sourcePanel.recent'
  | 'gov.opEqual'
  | 'gov.joinAll'
  | 'gov.joinAny'
  | 'gov.summaryHours'
  | 'gov.summaryDays'
  | 'gov.summaryWindow'
  | 'gov.fieldTemperatureC'
  | 'gov.fieldTemperatureMaxC'
  | 'gov.fieldTemperatureMinC'
  | 'gov.fieldRelativeHumidityPct'
  | 'gov.fieldWindSpeedMs'
  | 'gov.fieldPrecipitationMm'
  | 'gov.fieldSoilMoisturePct'
  | 'gov.fieldSunshineHours'
  | 'gov.customRangeInvalid'
  | 'gov.addPlot'
  | 'gov.editPlot'
  | 'gov.manageStages'
  | 'gov.queryDateLabel'
  | 'gov.searchPlotsPlaceholder'
  | 'gov.archiveLoading'
  | 'gov.archiveEmpty'
  | 'gov.colArea'
  | 'gov.colStation'
  | 'gov.colHarvest'
  | 'gov.colActions'
  | 'gov.stageCountBadge'
  | 'gov.plotSaved'
  | 'gov.plotModalCreateTitle'
  | 'gov.plotModalEditTitle'
  | 'gov.plotIdLabel'
  | 'gov.plotNameLabel'
  | 'gov.townLabel'
  | 'gov.villageLabel'
  | 'gov.areaMuLabel'
  | 'gov.varietyLabel'
  | 'gov.enterpriseLabel'
  | 'gov.sowingDateLabel'
  | 'gov.harvestDateLabel'
  | 'gov.primaryStationLabel'
  | 'gov.sowingRatioLabel'
  | 'gov.femaleParentLabel'
  | 'gov.maleParentLabel'
  | 'gov.plotIdRequired'
  | 'gov.plotAreaInvalid'
  | 'gov.plotHarvestBeforeSowing'
  | 'gov.stagesPanelTitle'
  | 'gov.addStage'
  | 'gov.editStage'
  | 'gov.stagesLoading'
  | 'gov.stagesEmpty'
  | 'gov.stageCodeLabel'
  | 'gov.stageNameLabel'
  | 'gov.stageStartLabel'
  | 'gov.stageEndLabel'
  | 'gov.stageSourceLabel'
  | 'gov.stageReasonLabel'
  | 'gov.stageSaved'
  | 'gov.stageRequiredError'
  | 'gov.stageDateOrderError'
  | 'gov.stageCustomCode'
  | 'gov.stageEmergence'
  | 'gov.stageSeedling'
  | 'gov.stageJointing'
  | 'gov.stageTasseling'
  | 'gov.stagePollination'
  | 'gov.stageFilling'
  | 'gov.stageMaturity'
  | 'gov.sourceManualConfirmed'
  | 'gov.sourceFieldSurvey'
  | 'gov.sourceEstimated'
  | 'gov.revisionsTitle'
  | 'gov.revisionsEmpty'
  | 'gov.revActionCreate'
  | 'gov.revActionUpdate'
  | 'gov.landIdle'
  | 'gov.landPlanted'
  | 'gov.tplAdd'
  | 'gov.tplEdit'
  | 'gov.tplLoading'
  | 'gov.tplEmpty'
  | 'gov.tplSelectHint'
  | 'gov.tplReportType'
  | 'gov.tplStatus'
  | 'gov.tplStatusEffective'
  | 'gov.tplStatusDraft'
  | 'gov.tplStatusDisabled'
  | 'gov.tplVariablesTitle'
  | 'gov.tplVarKey'
  | 'gov.tplVarLabel'
  | 'gov.tplVarDefault'
  | 'gov.tplVarRequired'
  | 'gov.tplVarOptional'
  | 'gov.tplAddVar'
  | 'gov.tplRemove'
  | 'gov.tplSectionsTitle'
  | 'gov.tplSectionCode'
  | 'gov.tplSectionTitle'
  | 'gov.tplSectionBody'
  | 'gov.tplAddSection'
  | 'gov.tplMoveUp'
  | 'gov.tplMoveDown'
  | 'gov.tplPreviewTitle'
  | 'gov.tplPreviewMissing'
  | 'gov.tplPreviewPlaceholder'
  | 'gov.tplCreateTitle'
  | 'gov.tplIdLabel'
  | 'gov.tplVersionLabel'
  | 'gov.tplNameLabel'
  | 'gov.tplSaved'
  | 'gov.tplValidationName'
  | 'gov.tplValidationSections'
  | 'gov.tplValidationVars'
  | 'gov.tplSectionSummary'
  | 'unit.windSpeed'
  | 'unit.precipitation'
  | 'layer.button'
  | 'plot.stationShort'
  | 'plot.forecastShort'
  | 'plot.riskShort'
  | 'map.zoomIn'
  | 'map.zoomOut'
  | 'map.resetView'
  | 'grid.loadFailed'
  | 'grid.windLoadFailed'
  | 'risk.loadFailed'
  | 'panel.obsLoadFailed'
  | 'panel.obsBadge'
  | 'panel.fcstBadge'
  | 'layer.sectionBaseMap'
  | 'layer.sectionMetrics'
  | 'layer.sectionOverlays'
  | 'layer.sectionGridExtras'
  | 'layer.sectionClipRegion'
  | 'workbench.pullUpDetails'
  | 'workbench.collapseDetails'
  | 'workbench.expandSheet'
  | 'workbench.restoreSheet'
  | 'workbench.clearSearch'
  | 'legend.stations'
  | 'legend.plots'
  | 'panel.collapse'
  | 'panel.expandChart'
  | 'panel.riskPeak24h'
  | 'module.placeholderBadge'
  | 'module.placeholderScopeLabel'
  | 'module.placeholderHint'
  | 'module.growthMonitor.navTitle'
  | 'module.growthMonitor.pageTitle'
  | 'module.growthMonitor.pageSubtitle'
  | 'module.growthMonitor.scope'
  | 'module.disasterAssess.navTitle'
  | 'module.disasterAssess.pageTitle'
  | 'module.disasterAssess.pageSubtitle'
  | 'module.disasterAssess.scope'
  | 'module.farmingGuide.navTitle'
  | 'module.farmingGuide.pageTitle'
  | 'module.farmingGuide.pageSubtitle'
  | 'module.farmingGuide.scope'
  | 'products.tabReview'
  | 'products.tabStageAnalysis'
  | 'products.tabMaterialGen'
  | 'products.tabHistoryArchive'
  | 'products.tabServiceStats'
  | 'products.stageAnalysis.subtitle'
  | 'products.stageAnalysis.scope'
  | 'products.materialGen.subtitle'
  | 'products.materialGen.scope'
  | 'products.historyArchive.subtitle'
  | 'products.historyArchive.scope'
  | 'products.serviceStats.subtitle'
  | 'products.serviceStats.scope'
  | 'config.navTitle'
  | 'config.pageTitle'
  | 'config.pageSubtitle'
  | 'config.tabArchive'
  | 'config.tabKnowledge'
  | 'config.tabRules'
  | 'config.tabTemplates'
  | 'config.tabAnnualPlan'
  | 'config.tabServiceTargets'
  | 'config.tabChannels'
  | 'config.annualPlan.subtitle'
  | 'config.annualPlan.scope'
  | 'config.serviceTargets.subtitle'
  | 'config.serviceTargets.scope'
  | 'config.channels.subtitle'
  | 'config.channels.scope'
  | 'collab.audienceGroupLabel'
  | 'collab.audienceMeteorology'
  | 'collab.audienceAgriculture'
  | 'collab.audienceGrower'
  | 'collab.pinnedContextLabel'
  | 'collab.candidateContextLabel'
  | 'collab.globalContextLabel'
  | 'collab.attachCandidate'
  | 'collab.dismissCandidate'
  | 'collab.unbindContext'
  | 'collab.switchToCurrentPage'
  | 'collab.quickProductCheck'
  | 'collab.quickProductCheckPrompt'
  | 'collab.quickProductGrower'
  | 'collab.quickProductGrowerPrompt'
  | 'collab.quickProductDeriveAgri'
  | 'collab.quickProductDeriveAgriPrompt'
  | 'collab.quickWeatherExplain'
  | 'collab.quickWeatherExplainPrompt'
  | 'collab.quickWeatherDraft'
  | 'collab.quickWeatherDraftPrompt'
  | 'proposal.cardTitle'
  | 'proposal.metaSummary'
  | 'proposal.statusPending'
  | 'proposal.statusStaged'
  | 'proposal.statusSaved'
  | 'proposal.statusRejected'
  | 'proposal.statusStale'
  | 'proposal.openInReview'
  | 'proposal.reject'
  | 'proposal.stageToEditor'
  | 'proposal.overwriteLocalAndStage'
  | 'proposal.forceAdoptWithoutBaseline'
  | 'proposal.copySuggestion'
  | 'proposal.copied'
  | 'proposal.currentEditorLabel'
  | 'proposal.aiSuggestedLabel'
  | 'proposal.localConflictWarn'
  | 'proposal.missingBaselineWarn'
  | 'proposal.staleWarn'
  | 'proposal.stagedNotice'
  | 'proposal.savedNotice'
  | 'products.aiPolish'
  | 'products.aiFactCheck'
  | 'products.aiGrowerTone'
  | 'products.aiPolishPrompt'
  | 'products.aiFactCheckPrompt'
  | 'products.aiGrowerTonePrompt'
  | 'products.deriveAgriculture'
  | 'products.deriveGrower'
  | 'products.derivePrompt'
  | 'products.derivedFrom'
  | 'products.localDraftRecovered'
  | 'products.localDraftStale'
  | 'products.discardLocalDraft'
  | 'products.remoteUpdatedBanner'
  | 'products.reloadServerVersion'
  | 'products.unsavedBadge'

/** English agricultural scene messages. */
export const en: Record<SceneKey, string> = {
  'analysis.loading': 'Preparing analysis…',
  'analysis.unavailable': 'Analysis result is unavailable',
  'analysis.csv': 'Download CSV',
  'analysis.png': 'Save chart as PNG',
  'analysis.chart': 'Analysis chart',
  'analysis.table': 'Analysis table',
  'analysis.map': 'Map',
  'analysis.locate': 'Locate',
  'analysis.missing': 'Missing',
  'analysis.empty': 'No matching rows',
  'analysis.pages': 'Table pages',
  'analysis.previous': 'Previous',
  'analysis.next': 'Next',
  'analysis.sources': 'Sources and limitations',
  'delivery.latest': 'Downloads use the current server version. Review and publish in the product workbench.',
  'delivery.previewUnavailable': 'The saved result has no draft body. View the current document through download.',
  'delivery.word': 'Download current Word',
  'delivery.pdf': 'Download current PDF',
  'delivery.busy': 'Exporting…',
  'delivery.failed': 'Export failed. Try again',
  'delivery.retry': 'Retry',
  'delivery.preview': 'Preview draft',
  'delivery.review': 'Draft · Requires human review',
  'delivery.unavailable': 'Product result is unavailable',
  'delivery.workbench': 'Open product workbench',
  'plot.search': 'Search plots, areas or enterprises', 'plot.noMatches': 'No matching plots',
  'plot.location': 'Location', 'plot.area': 'Area', 'plot.mu': 'mu', 'plot.crop': 'Crop', 'plot.station': 'Associated station', 'plot.enterprise': 'Enterprise',
  'plot.stationAction': 'View station', 'plot.forecastAction': 'View forecast', 'plot.riskAction': 'Assess risks',
  'plot.stationPrompt': 'Call get_plot_details for plot {plot}, then get_station_observations for its associated station {station}.',
  'plot.forecastPrompt': 'Call get_plot_details for plot {plot}, then get_weather_forecast for its next 72 hours.',
  'plot.riskPrompt': 'Call evaluate_agri_risk for plot {plot} over the next 72 hours across all applicable hazards and generate an official thematic map. Report the matched rules, evidence, and demonstration threshold notice.',
  'case.loading': 'Searching cases…', 'case.failed': 'Case request failed', 'case.unavailable': 'Case details are unavailable',
  'case.searchTitle': 'Historical cases', 'case.mock': 'Simulated', 'case.empty': 'No matching cases',
  'case.matches': 'Matched filters', 'case.noFilters': 'None specified', 'case.missing': 'Missing information',
  'case.noneRecorded': 'None listed', 'case.viewEvidence': 'View evidence', 'case.source': 'Source', 'case.fullText': 'Full text',
  'case.stagePollination': 'Tasseling and silking', 'case.stageSeedling': 'Seedling', 'case.stageFilling': 'Grain filling', 'case.stageMaturity': 'Maturity',
  'case.hazardHeat': 'Heat', 'case.hazardCold': 'Low temperature', 'case.hazardWindRain': 'Wind and rain lodging',
  'case.weather': 'Weather summary', 'case.maximum': 'Maximum temperature', 'case.minimum': 'Minimum temperature', 'case.duration': 'Event duration', 'case.soil': 'Soil water', 'case.wind': 'Maximum wind', 'case.rain': 'Rainfall', 'case.classification': 'Stage / hazard',
  'case.period': 'Period', 'case.parents': 'Male / female parent', 'case.unknown': 'Unknown', 'case.impact': 'Observed impact',
  'case.recommended': 'Recommended', 'case.executed': 'Executed', 'case.outcome': 'Outcome', 'case.limitations': 'Limitations',
  'row.title': 'Scene',
  'row.weatherTitle': 'Weather',
  'row.unknown': 'Unknown action',
  'panel.title': 'Map',
  'panel.guideDescription': 'View agricultural stations and plots on the map, with weather charts beside the conversation.',
  'panel.leafletMissing': 'The map could not load. Refresh the page or check that the local Leaflet files are installed.',
  'panel.status': 'Latest:',
  'panel.idle': 'idle',
  'panel.weatherTitle': 'Weather charts',
  'panel.noData': 'No chart data for the latest tool result.',
  'panel.offline': 'This station is offline — no readings to show.',
  'panel.close': 'Close',
  'panel.expand': 'Expand / collapse',
  'panel.reopenChart': 'Show weather chart',
  'panel.analyze': 'Analyze in chat',
  'panel.analyzing': 'Analyzing…',
  'panel.analyzeFailed': 'Could not reach the session.',
  'panel.analyzePrompt': 'Analyze the {metrics} readings of {station} over the past 24 hours and give farming advice.',
  'panel.metricSeparator': ', ',
  'panel.noteLabel': 'Analysis',
  'panel.simulatedData': 'Simulated data',
  'panel.ruleVersion': 'Rule version',
  'panel.observedAt': 'Observed at',
  'panel.snapshotAt': 'Catalog snapshot',
  'panel.observationRange': 'Observation range',
  'panel.queryRange': 'Query interval (start excluded, end included)',
  'panel.forecastIssuedAt': 'Forecast issued at',
  'panel.visibleMetrics': 'Metrics',
  'panel.riskSummary': 'Risk summary',
  'panel.noRisk': 'No demonstration threshold was triggered in this period.',
  'panel.threshold': 'Threshold',
  'panel.maximum': 'Period maximum',
  'panel.minimum': 'Period minimum',
  'panel.triggeredAt': 'Triggered at',
  'panel.demoDisclaimer': 'Based on simulated data and demonstration rules; for system testing only.',
  'panel.dataReady': 'Scene data ready',
  'panel.stateUpdating': 'Updating dashboard…',
  'panel.stateUpdateFailed': 'Dashboard update failed. Please retry.',
  'panel.reportTitle': 'Weather service report draft',
  'panel.reportMock': 'Simulated data',
  'panel.reportReview': 'Human review required',
  'panel.reportIssuedAt': 'Issued',
  'panel.reportWindow': 'Forecast window',
  'panel.reportSources': 'Traceable sources',
  'panel.reportInvalid': 'The report result is incomplete and cannot be displayed.',
  'panel.stationLegend': 'Station status',
  'status.normal': 'Normal',
  'status.warning': 'Warning',
  'status.danger': 'Danger',
  'status.offline': 'Offline',
  'status.no_data': 'No data',
  'baseMap.label': 'Base map',
  'baseMap.satellite': 'Satellite',
  'baseMap.street': 'Street',
  'baseMap.dark': 'Dark',
  'baseMap.terrain': 'Terrain',
  'metric.temperature': 'Temperature',
  'metric.humidity': 'Humidity',
  'metric.windSpeed': 'Wind speed',
  'metric.precipitation': 'Precipitation',
  'metric.soilMoisture': 'Soil moisture',
  'table.station': 'Station',
  'table.type': 'Alert',
  'table.current': 'Current',
  'table.threshold': 'Threshold',
  'table.time': 'Time',
  'workbench.navTitle': 'Weather dashboard',
  'risk.pending': 'Not assessed',
  'grid.coordinates': '{longitude}°E, {latitude}°N',
  'workbench.mapDetails': 'Weather details and trends',
  'workbench.pageTitle': 'Weather dashboard',
  'workbench.pageSubtitle': 'Observations, soil moisture, forecasts, and historical/climatology comparisons.',
  'workbench.modeObservations': 'Observations',
  'workbench.modeForecast': 'Forecast',
  'workbench.modeComparison': 'Comparison',
  'workbench.modeKnowledge': 'Knowledge base',
  'knowledge.navTitle': 'Knowledge base',
  'knowledge.pageTitle': 'Seed production knowledge library',
  'knowledge.pageSubtitle': 'Organize seed-corn procedures, advice, and cases in seven categories, tagged by growth stage, region, and season validity.',
  'knowledge.unavailable': 'Knowledge management requires the PostgreSQL backend service',
  'knowledge.upload': 'Upload file',
  'knowledge.purgeExpired': 'Clean expired files',
  'knowledge.purging': 'Cleaning…',
  'knowledge.purgeResult': 'Cleaned {docs} expired documents ({vectors} index entries removed)',
  'knowledge.refresh': 'Refresh',
  'knowledge.kpiTotal': 'Total files',
  'knowledge.kpiSearchable': 'Enabled',
  'knowledge.kpiPendingReview': 'Pending review',
  'knowledge.kpiProcessing': 'Organizing',
  'knowledge.kpiDisabledExpired': 'Removed / expired',
  'knowledge.kpiActiveVectors': 'Indexed items',
  'knowledge.searchPlaceholder': 'Search title, file name, or source',
  'knowledge.filterCategoryAll': 'All categories',
  'knowledge.filterReviewAll': 'All review states',
  'knowledge.filterLifecycleAll': 'All states',
  'knowledge.filterExpiredOnly': 'Expired only',
  'knowledge.catMaterial': 'Guides & standards',
  'knowledge.catRule': 'Hazard rules',
  'knowledge.catGrowthAdvice': 'Growth stage advice',
  'knowledge.catCase': 'Historical cases',
  'knowledge.catExpertExp': 'Expert experience',
  'knowledge.catTemplate': 'Service templates',
  'knowledge.catIndicator': 'Indicator results',
  'knowledge.statusSearchable': 'Enabled',
  'knowledge.statusPendingReview': 'Pending review',
  'knowledge.statusApproved': 'Approved',
  'knowledge.statusRejected': 'Returned',
  'knowledge.statusDisabled': 'Removed',
  'knowledge.statusDeleted': 'Removed',
  'knowledge.statusExpired': 'Expired',
  'knowledge.statusQueued': 'Waiting',
  'knowledge.statusParsing': 'Reading file',
  'knowledge.statusChunking': 'Splitting sections',
  'knowledge.statusEmbedding': 'Building search index',
  'knowledge.statusCompleted': 'Ready',
  'knowledge.statusFailed': 'Failed',
  'knowledge.emptyDocs': 'No documents yet. Click "Upload file" to import Word, PDF, Markdown, or text files.',
  'knowledge.selectDocHint': 'Select a document on the left to review its details, inspect split content, or enable it.',
  'knowledge.tabOverview': 'Details',
  'knowledge.tabChunks': 'Split content',
  'knowledge.tabRetrieve': 'Test search',
  'knowledge.chunksCount': 'Sections',
  'knowledge.vectorsCount': 'Indexed',
  'knowledge.pipelineTitle': 'File processing details',
  'knowledge.pipelineProgress': 'Progress',
  'knowledge.pipelineWarnings': 'Notices',
  'knowledge.pipelineReprocess': 'Re-organize file',
  'knowledge.pipelineReprocessing': 'Organizing…',
  'knowledge.chunkSizeLabel': 'Target section length',
  'knowledge.chunkOverlapLabel': 'Section overlap',
  'knowledge.reviewTitle': 'Review note',
  'knowledge.reviewCommentPlaceholder': 'Optional note or reason for returning this file',
  'knowledge.reviewApprove': 'Approve & enable',
  'knowledge.reviewReject': 'Return',
  'knowledge.reviewLogsTitle': 'Activity history',
  'knowledge.reviewLogsEmpty': 'No activity recorded yet.',
  'knowledge.actionDisable': 'Remove from search',
  'knowledge.actionSoftDelete': 'Remove',
  'knowledge.disableModalTitle': 'Remove this document from search?',
  'knowledge.disableModalDesc': 'Once removed, the assistant will immediately stop citing this document. Original records stay archived and can be re-enabled later.',
  'knowledge.disableReasonPlaceholder': 'Optional reason (e.g. outdated guide or replaced by a newer edition)',
  'knowledge.disableConfirm': 'Confirm removal',
  'knowledge.cancel': 'Cancel',
  'knowledge.metaTitle': 'Basic info & validity',
  'knowledge.metaSourceOrg': 'Source organization',
  'knowledge.metaValidFrom': 'Valid from',
  'knowledge.metaValidTo': 'Valid until',
  'knowledge.metaSave': 'Save changes',
  'knowledge.metaSaving': 'Saving…',
  'knowledge.metaSaved': 'Saved',
  'knowledge.uploadModalTitle': 'Upload document',
  'knowledge.uploadFileLabel': 'Choose file (.docx, .pdf, .md, .txt)',
  'knowledge.uploadFileHint': 'The system will read and split your file automatically. Review and enable it when ready.',
  'knowledge.uploadTitleLabel': 'Title',
  'knowledge.uploadCategoryLabel': 'Category',
  'knowledge.uploadSourceOrgLabel': 'Source organization',
  'knowledge.uploadGrowthLabel': 'Growth stages (comma-separated)',
  'knowledge.uploadHazardLabel': 'Hazard types (comma-separated)',
  'knowledge.uploadSubmit': 'Upload',
  'knowledge.uploadSubmitting': 'Uploading…',
  'knowledge.uploadFileRequired': 'Please choose a file first',
  'knowledge.uploadFileTooLarge': 'File exceeds the 30 MB upload limit',
  'knowledge.chunksLevelChild': 'By paragraph',
  'knowledge.chunksLevelParent': 'By chapter',
  'knowledge.chunksTypeTable': 'Table',
  'knowledge.chunksTypeText': 'Text',
  'knowledge.chunksTypeParent': 'Chapter',
  'knowledge.chunksVectorReady': 'Indexed',
  'knowledge.chunksVectorCleared': 'Not indexed',
  'knowledge.chunksEmpty': 'No split content yet.',
  'knowledge.chunksPageInfo': 'Page {page} / {totalPages} · {total} items',
  'knowledge.chunksPrev': 'Previous',
  'knowledge.chunksNext': 'Next',
  'knowledge.chunksPageLabel': 'Page',
  'knowledge.retrieveTitle': 'Test assistant search',
  'knowledge.retrievePlaceholder': 'Ask a question to check which enabled documents the assistant will find',
  'knowledge.retrieveAction': 'Search',
  'knowledge.retrieveRunning': 'Searching…',
  'knowledge.retrieveEmpty': 'No enabled documents matched this question.',
  'knowledge.retrieveSummary': 'Found {returned} matching passages in {ms} ms',
  'knowledge.retrieveShowParent': 'View full chapter',
  'knowledge.retrieveHideParent': 'Hide full chapter',
  'knowledge.retrieveParentLabel': 'Full chapter',
  'knowledge.retrieveRelatedCondition': 'Linked condition context',
  'knowledge.retrieveRelatedTable': 'Linked reference table',
  'knowledge.importedNoReprocess': 'Imported literature extracts preserve verified parent-child links and must be updated through the literature import workflow rather than re-organized here.',
  'knowledge.loadFailed': 'Unable to load documents',
  'knowledge.actionFailed': 'Action failed',
  'knowledge.stageDuration': '{ms} ms',
  'knowledge.stageChunkStats': '{parents} chapters / {children} paragraphs',
  'knowledge.stageVectorStats': '{vectors} indexed',
  'knowledge.retrieveTopK': 'Top {k}',
  'knowledge.retrieveDenseScore': 'semantic {score}',
  'knowledge.retrieveSparseScore': 'keyword {score}',
  'knowledge.retrieveFinalScore': 'score {score}',
  'knowledge.filterQuickAll': 'All',
  'knowledge.filterQuickActive': 'Enabled',
  'knowledge.filterQuickPending': 'Pending review',
  'knowledge.filterQuickInactive': 'Removed / expired',
  'knowledge.docParagraphSummary': '{category} · {count} paragraphs',
  'knowledge.uploadAdvancedToggle': 'Advanced options (tags & split settings)',
  'knowledge.pipelineToggleShow': 'Show processing details & advanced settings',
  'knowledge.pipelineToggleHide': 'Hide processing details',
  'knowledge.retrieveMatchPct': 'Match {pct}%',
  'knowledge.actionApproveLog': 'Approved & enabled',
  'knowledge.actionRejectLog': 'Returned',
  'knowledge.actionDisableLog': 'Removed from search',
  'knowledge.actionRestoreLog': 'Re-organized',
  'knowledge.actionPurgeLog': 'Expired cleanup',
  'knowledge.filterQuickDisabled': 'Removed',
  'knowledge.filterQuickExpired': 'Expired',
  'knowledge.tabIndexes': 'Index versions',
  'knowledge.actionRestore': 'Restore & re-organize',
  'knowledge.authoritativeBadge': 'Authoritative',
  'knowledge.validUntil': 'Valid until',
  'knowledge.validityWindow': 'Valid season',
  'knowledge.validityPermanent': 'No expiry',
  'knowledge.duplicateNotice': 'Duplicate file detected (matches {id})',
  'knowledge.disabledInfo': 'Removed reason: {reason}',
  'knowledge.metaAuthorityNote': 'Authority note',
  'knowledge.metaAuthoritative': 'Mark as authoritative source',
  'knowledge.metaAreaScope': 'Applicable areas (comma-separated)',
  'knowledge.metaGrowthScope': 'Applicable growth stages (comma-separated)',
  'knowledge.metaHazardType': 'Applicable hazards (comma-separated)',
  'knowledge.metaFileSize': 'File size',
  'knowledge.metaCreatedBy': 'Uploaded by',
  'knowledge.metaIndexVersion': 'Index version',
  'knowledge.jobHistoryTitle': 'Processing history',
  'knowledge.retrieveFilterStages': 'Growth stages (comma-separated)',
  'knowledge.retrieveFilterHazards': 'Hazards (comma-separated)',
  'knowledge.retrieveFilterRegions': 'Regions (comma-separated)',
  'knowledge.retrieveFilterIndexVersion': 'Target index version (optional)',
  'knowledge.indexTitle': 'Search index versions',
  'knowledge.indexActiveLabel': 'Active version',
  'knowledge.indexLoading': 'Loading index versions…',
  'knowledge.indexEmpty': 'No index releases recorded yet.',
  'knowledge.indexRebuild': 'Rebuild new version',
  'knowledge.indexRebuilding': 'Rebuilding…',
  'knowledge.indexTargetVersion': 'Target version (e.g. v2)',
  'knowledge.indexNotes': 'Release notes (optional)',
  'knowledge.indexVersionRequired': 'Enter a target version identifier',
  'knowledge.indexRebuildOk': 'Index version {version} built as canary',
  'knowledge.indexActivate': 'Activate',
  'knowledge.indexActivating': 'Switching…',
  'knowledge.indexActivateOk': 'Active index switched to {version}',
  'knowledge.indexRollback': 'Roll back active version',
  'knowledge.indexRollbackOk': 'Rolled back active index to {version}',
  'knowledge.indexCanaryOpen': 'Canary evaluate',
  'knowledge.indexCanaryRun': 'Run evaluation',
  'knowledge.indexCanaryRunning': 'Evaluating…',
  'knowledge.indexCanaryQueries': 'Evaluation queries (one per line)',
  'knowledge.indexCanaryRequired': 'Enter at least one evaluation query',
  'knowledge.indexCanarySummary': 'Baseline {baseline} · Hit rate {hitRate} · Avg {ms} ms',
  'knowledge.indexStatusActive': 'Active',
  'knowledge.indexStatusCanary': 'Canary',
  'knowledge.indexStatusBuilding': 'Building',
  'knowledge.indexStatusArchived': 'Archived',
  'knowledge.indexStatusRolledBack': 'Rolled back',
  'knowledge.indexStatusFailed': 'Failed',
  'knowledge.indexStats': '{vectors} vectors · {docs} docs',
  'knowledge.indexParent': 'Parent: {version}',
  'knowledge.indexQuota': 'Worker quota: {details}',
  'workbench.refresh': 'Refresh',
  'workbench.exportCsv': 'Export CSV',
  'workbench.retry': 'Retry',
  'workbench.loading': 'Loading agricultural service data…',
  'workbench.loadFailed': 'Unable to load station and plot catalog from the agricultural service',
  'workbench.queryFailed': 'Unable to fetch the requested weather data',
  'workbench.kpiOnline': 'Online stations',
  'workbench.kpiOffline': 'Offline / no data',
  'workbench.kpiAlerts': 'Alert stations',
  'workbench.kpiPlots': 'Seed-corn plots',
  'workbench.kpiSnapshot': 'Latest snapshot',
  'workbench.searchStations': 'Search stations by name or ID',
  'workbench.searchPlots': 'Search plots, towns, or enterprises',
  'workbench.filterAll': 'All',
  'workbench.filterOnline': 'Online',
  'workbench.filterAlert': 'Alerts',
  'workbench.filterOffline': 'Offline',
  'workbench.emptyStations': 'No stations match the current filter.',
  'workbench.emptyPlots': 'No plots match the current filter.',
  'workbench.windowLabel': 'Window',
  'workbench.window24h': '24h',
  'workbench.window48h': '48h',
  'workbench.window72h': '72h',
  'workbench.window7d': '7 days',
  'workbench.layoutOverlay': 'Overlay',
  'workbench.layoutSplit': 'Split',
  'workbench.compareHint': 'Select at least 2 online stations on the left to compare on one shared time axis.',
  'workbench.compareSelected': 'Selected',
  'workbench.statsMax': 'Period maximum',
  'workbench.statsMin': 'Period minimum',
  'workbench.statsRainSum': 'Cumulative precipitation',
  'workbench.statsCompleteness': 'Valid samples',
  'workbench.statsComplete': 'Complete',
  'workbench.statsIncomplete': 'Incomplete',
  'workbench.growthStage': 'Growth stage',
  'workbench.forecastRun': 'Forecast run',
  'workbench.validRange': 'Valid window',
  'workbench.riskAuto': 'Auto by growth stage',
  'workbench.riskHeat': 'Heat stress',
  'workbench.riskCold': 'Low temperature',
  'workbench.riskWindRain': 'Wind & rain lodging',
  'workbench.riskPlannedRain': 'Continuous rain',
  'workbench.riskPlannedHeavyRain': 'Heavy rain',
  'workbench.riskPlannedDrought': 'Drought',
  'workbench.riskPlannedTag': 'Rule pending',
  'workbench.riskLevelHigh': 'High risk',
  'workbench.riskLevelModerate': 'Moderate risk',
  'workbench.riskLevelLow': 'Low risk',
  'workbench.riskRunAction': 'Re-run assessment',
  'workbench.riskAssessing': 'Assessing…',
  'workbench.riskRuleIds': 'Rule ID',
  'workbench.riskAuthority': 'Authority',
  'workbench.riskDuration': 'Duration',
  'workbench.riskWindow': 'Triggered window',
  'workbench.matchedValue': 'Matched value',
  'workbench.windowMetrics': 'Window metrics',
  'workbench.riskHoursUnit': 'h',
  'workbench.riskEvidence': 'Traceable evidence',
  'workbench.riskChartTitle': 'Same-source forecast & rule threshold',
  'workbench.riskTraceId': 'Trace ID',
  'workbench.riskThresholdHeading': 'Rule threshold',
  'workbench.handoffReport': 'Draft report in chat',
  'workbench.handoffPrompt': 'Generate an agricultural weather service report draft for plot {plot} using forecast_run_id={run}, growth_record_id={stage}, hours={hours}, trace_id={trace}. Keep deterministic risk facts and review markers unchanged.',
  'workbench.realData': 'Operational data',
  'workbench.datasetVersion': 'Dataset',
  'workbench.noReadings': 'No valid readings in this interval.',
  'workbench.csvTime': 'Time',
  'workbench.csvStation': 'Station',
  'workbench.csvQuality': 'Quality',
  'workbench.csvStatus': 'Status',
  'workbench.csvLeadHours': 'LeadHours',
  'workbench.warningsTitle': 'Official weather warnings',
  'workbench.warningOfficial': 'Official signal',
  'workbench.warningDemo': 'Demo sample',
  'workbench.forecastSourceLabel': 'Source',
  'workbench.forecastSourceGrid': 'Local grid forecast',
  'workbench.forecastSourceMock': 'Scenario forecast',
  'workbench.forecastStep': 'Step',
  'workbench.productRuns': 'Element runs',
  'workbench.precipitationProduct': 'Precipitation accumulation',
  'workbench.missingProducts': 'Missing runs',
  'workbench.windowCustom': 'Custom',
  'workbench.customStart': 'Start',
  'workbench.customEnd': 'End',
  'workbench.applyCustomRange': 'Apply',
  'workbench.freshnessDelayed': 'Data delayed',
  'workbench.freshnessExpired': 'Data expired',
  'workbench.stationRelationPending': 'Station unconfirmed',
  'workbench.stationRelationConfirmed': 'Station confirmed',
  'workbench.stationRelationConfirmAction': 'Confirm station',
  'workbench.unassignedTown': 'Unassigned town',
  'workbench.forecastThresholdNote': 'Dashed lines are reference thresholds from enabled rules applicable to the current growth stage, not triggered alerts',
  'situation.warnings': 'Active warnings',
  'situation.highRiskBases': 'High-risk bases',
  'situation.pendingReview': 'Pending review',
  'situation.liveStations': 'Live stations',
  'layer.controls': 'Map layers',
  'layer.stations': 'Auto stations',
  'layer.parcels': 'Seed bases',
  'layer.grid': 'Forecast grid',
  'layer.observationGrid': 'Hourly observation grid',
  'grid.observationUnavailable': 'No observation grid at this time, or loading failed',
  'grid.forecastUnavailable': 'No forecast available after the current time',
  'layer.gridTem': 'Temperature',
  'layer.gridTemMax': 'Max temp (12h)',
  'layer.gridTemMin': 'Min temp (12h)',
  'layer.gridPre': 'Precip (3h)',
  'layer.gridPre12': 'Precip (12h)',
  'layer.gridWin': 'Wind speed',
  'layer.gridRhu': 'Humidity',
  'layer.gridVis': 'Visibility',
  'layer.gridValues': 'Grid values',
  'layer.windField': 'Wind flow',
  'layer.clipNingxia': 'Ningxia',
  'layer.clipWuzhong': 'Wuzhong',
  'layer.risk': 'Disaster risk',
  'layer.riskHigh': 'High',
  'layer.riskModerate': 'Moderate',
  'layer.riskLow': 'Low / None',
  'layer.riskPending': 'Pending data',
  'layer.warnings': 'Official warnings',
  'warnings.title': 'Official warnings',
  'warnings.empty': 'No active official warnings.',
  'warnings.official': 'Official',
  'warnings.demo': 'Simulated',
  'grid.obsHint': 'Forecast grid is shown on forecast slots',
  'grid.resetFilter': 'All',
  'timeline.label': 'Unified weather timeline',
  'timeline.previous': 'Previous time',
  'timeline.next': 'Next time',
  'timeline.play': 'Play',
  'timeline.pause': 'Pause',
  'timeline.observation': 'Obs',
  'timeline.forecast': 'Fcst',
  'timeline.empty': 'No timeline slots',
  'card.riskTitle': 'Agrometeorological risk assessment',
  'card.mapTitle': 'Thematic map artifact',
  'card.loadingImage': 'Loading authenticated PNG…',
  'card.imageError': 'Failed to load thematic map preview',
  'card.downloadPng': 'Download PNG',
  'card.switchEnterprise': 'Enterprise brief style',
  'card.switchOfficial': 'Official report style',
  'card.draftWithMap': 'Draft report with map',
  'card.draftWithMapPrompt': 'Generate an agricultural weather report draft from thematic map {artifactId}. Pass this exact ID in map_artifact_ids to generate_service_product_draft and preserve the map\'s evidence and coverage.',
  'card.conflictBadge': 'Multi-rule conflict',
  'card.missingDataBadge': 'Pending missing data',
  'card.viewAnchor': 'Verify source anchor',
  'card.anchorTitle': 'Verified knowledge source',
  'card.anchorVerified': 'Secondary auth verified',
  'card.anchorLoading': 'Verifying source access…',
  'card.anchorFailed': 'Unable to verify source anchor',
  'card.escalateManual': 'Escalate to expert',
  'card.escalatedReceipt': 'Ticket issued',
  'card.feedbackHelpful': 'Helpful',
  'card.feedbackInaccurate': 'Flag issue',
  'card.feedbackDone': 'Feedback saved',
  'products.navTitle': 'Service product management',
  'products.pageTitle': 'Service product management',
  'products.pageSubtitle': 'Stage analysis, material generation, review and publishing, archives, and service statistics.',
  'products.filterStatus': 'Filter status',
  'products.versionNumber': 'Version {number}',
  'products.statusAll': 'All statuses',
  'products.statusDraft': 'Draft',
  'products.statusPending': 'Pending review',
  'products.statusReturned': 'Returned',
  'products.statusApproved': 'Approved',
  'products.statusPublished': 'Published',
  'products.statusVoided': 'Voided',
  'products.empty': 'No service products yet.',
  'products.selectHint': 'Select a service product to inspect.',
  'products.colFacts': 'Assessment evidence and maps',
  'products.colKnowledge': 'Knowledge sources',
  'products.colContent': 'Product text',
  'products.noCitations': 'No knowledge citations attached.',
  'products.diffTitle': 'AI original vs manual edit diff',
  'products.commentPlaceholder': 'Review / return / void comment…',
  'products.saveDraft': 'Save draft',
  'products.submitReview': 'Submit for review',
  'products.returnDraft': 'Return',
  'products.approve': 'Approve & freeze',
  'products.publish': 'Publish',
  'products.void': 'Void',
  'products.exportDocx': 'Download Word',
  'products.exportPdf': 'Download PDF',
  'products.loadFailed': 'Failed to load service products',
  'products.actionFailed': 'Product workflow action failed',
  'delivery.openProduct': 'Open in review workbench',
  'card.draftWithRisk': 'Draft report from assessment',
  'card.draftWithRiskPrompt': 'Generate an agricultural weather report draft using the saved assessment {assessmentId}. Pass this exact assessment_id to generate_service_product_draft. Preserve the recorded findings and evidence.',
  'card.draftFailed': 'Could not send the draft request. Try again.',
  'products.loading': 'Loading service products…',
  'products.loadingDetail': 'Loading product details…',
  'products.detailFailed': 'Could not load this product. Try refreshing.',
  'products.mapFailed': 'Could not load the attached map',
  'products.mapCaption': 'Thematic map {id}',
  'products.unknown': 'Unknown',
  'products.noFacts': 'No assessment facts have been saved with this version.',
  'products.factUnavailable': 'This version references assessment {id}. Its details were not saved with the draft.',
  'products.factOutcome': 'Assessment {id} found {outcome}.',
  'products.factPlot': 'Assessed plot {plot}.',
  'products.factMaxTemp': 'Recorded maximum temperature: {value} °C.',
  'products.factWindow': 'The assessment covers {start} through {end}.',
  'products.factStage': 'Growth stage: {stage}.',
  'products.factRun': 'Evidence includes forecast run {run}.',
  'products.factMissing': 'Missing data: {fields}.',
  'products.factConflict': 'The rules produced conflicting results. Review is required.',
  'products.factDemo': 'This assessment uses unverified demonstration thresholds.',
  'products.factUnassessed': 'No completed assessments for plots {plots}.',
  'products.riskCritical': 'Critical risk',
  'products.riskNone': 'No apparent risk',
  'products.riskConfirmed': 'A reviewer confirmed the calculation.',
  'products.riskOverridden': 'A reviewer changed the conclusion to {level}.',
  'products.riskRejected': 'A reviewer rejected this calculation.',
  'products.saveBeforeReview': 'Save your edits before submitting.',
  'products.beforeEdit': 'Original',
  'products.afterEdit': 'Edited',
  'gov.tabKnowledge': 'Knowledge',
  'gov.tabArchive': 'Seed-corn archive & Excel',
  'gov.tabRules': 'Hazard rules & replay (6)',
  'gov.tabTemplates': 'Service templates (5)',
  'gov.excelTemplate': 'Download Excel template',
  'gov.excelExport': 'Export archive Excel',
  'gov.excelImport': 'Batch import Excel',
  'gov.importOk': 'Batch import succeeded (plots/stages)',
  'gov.importBlocked': 'Batch import blocked by validation errors',
  'gov.loadFailed': 'Failed to load governance data',
  'gov.colPlot': 'Plot',
  'gov.colVariety': 'Variety',
  'gov.colParents': 'Parent lines / ratio',
  'gov.colSowing': 'Sowing date',
  'gov.colStage': 'Current growth stage',
  'gov.ruleEnable': 'Enable rule',
  'gov.ruleDisable': 'Disable rule',
  'gov.ruleReplay': 'Replay',
  'gov.replayResult': 'Replay result',
  'gov.tplRequired': 'Required variables',
  'gov.paramDemonstration': 'Demonstration thresholds · not business-verified',
  'gov.paramVerified': 'Thresholds verified',
  'gov.applicableStages': 'Applicable stages',
  'gov.viewThresholds': 'View threshold DSL',
  'gov.replaySource': 'Replay source (real history)',
  'gov.loadSequence': 'Load real sequence',
  'gov.sequenceRows': 'Rows',
  'gov.sequenceRange': 'Range',
  'gov.editSequence': 'Edit sequence (JSON)',
  'gov.replayNeedsSequence': 'Load a real sequence first',
  'gov.sequenceInvalid': 'Sequence JSON is invalid',
  'gov.replayStatusTriggered': 'Triggered',
  'gov.replayStatusNotTriggered': 'Not triggered',
  'gov.replayStatusInsufficient': 'Insufficient data',
  'gov.actionFailed': 'Action failed',
  'gov.stationLabel': 'Station',
  'gov.ruleVersion': 'Version',
  'gov.editRule': 'Edit thresholds',
  'gov.editConditions': 'Threshold DSL (JSON)',
  'gov.paramStatus': 'Parameter status',
  'gov.riskLevel': 'Risk level',
  'gov.compareReplay': 'Compare replay',
  'gov.saveRule': 'Save',
  'gov.cancelEdit': 'Cancel',
  'gov.beforeEdit': 'Before',
  'gov.afterEdit': 'After',
  'gov.conditionsInvalid': 'Threshold DSL must be a JSON object',
  'gov.saveFailed': 'Save failed',
  'gov.paramDemoOption': 'Demonstration thresholds',
  'gov.paramVerifiedOption': 'Verified thresholds',
  'gov.ruleFilterHazardAll': 'All hazards',
  'gov.ruleFilterStatusAll': 'All statuses',
  'gov.ruleFilterEnabled': 'Enabled',
  'gov.ruleFilterDisabled': 'Disabled',
  'gov.ruleEmpty': 'No rules match the current filters',
  'gov.hazardHeatStress': 'Heat stress',
  'gov.hazardContinuousRain': 'Continuous rain',
  'gov.hazardHighWind': 'High wind',
  'gov.hazardHeavyRain': 'Heavy rain',
  'gov.hazardDrought': 'Drought',
  'gov.hazardEarlyFrost': 'Early frost',
  'gov.ruleAdd': 'New rule',
  'gov.ruleCreateTitle': 'New risk rule',
  'gov.ruleCreated': 'Created rule {id}',
  'gov.ruleSaved': 'Saved rule {id}',
  'gov.ruleNameRequired': 'Rule name is required',
  'gov.ruleNameLabel': 'Rule name',
  'gov.ruleIdOptional': 'Rule ID (optional)',
  'gov.ruleHazardLabel': 'Hazard',
  'gov.rulePriority': 'Priority {priority}',
  'gov.rulePriorityLabel': 'Priority',
  'gov.ruleRecommendations': 'Recommendations: {codes}',
  'gov.ruleRecommendationsLabel': 'Recommendation codes (comma-separated)',
  'gov.ruleReviewStatus': 'Review: {status}',
  'gov.ruleThresholdSource': 'Source: {source}',
  'gov.dslModeType': 'Clause type',
  'gov.dslTypeConsecutiveHours': 'Consecutive hours',
  'gov.dslTypeWindowMax': 'Window maximum',
  'gov.dslTypeWindowMin': 'Window minimum',
  'gov.dslTypeWindowSum': 'Window sum',
  'gov.dslTypeWindowMean': 'Window mean',
  'gov.dslTypeConsecutiveDays': 'Consecutive days',
  'gov.dslFieldLabel': 'Observation field',
  'gov.dslOperatorLabel': 'Operator',
  'gov.dslValueLabel': 'Threshold value',
  'gov.dslMinHoursLabel': 'Min hours',
  'gov.dslMaxGapHoursLabel': 'Max gap hours',
  'gov.dslWindowHoursLabel': 'Window hours (optional)',
  'gov.dslAggLabel': 'Daily aggregation',
  'gov.dslAggSum': 'Sum',
  'gov.dslAggMax': 'Maximum',
  'gov.dslAggMin': 'Minimum',
  'gov.dslAggMean': 'Mean',
  'gov.dslMinDaysLabel': 'Min days',
  'gov.dslMinHoursPerDayLabel': 'Min hours per day',
  'gov.dslCompositeHint': 'Composite or multi-clause DSL rule; edit the JSON below directly',
  'gov.dslTypeSameHourAll': 'All conditions in the same hour',
  'gov.dslTypeAllOf': 'All conditions',
  'gov.dslTypeAnyOf': 'Any condition',
  'gov.dslAddCondition': 'Add condition',
  'gov.dslRemoveCondition': 'Remove condition',
  'gov.dslAdvancedJson': 'Advanced: raw condition JSON',
  'workbench.meanHumidity': 'Average relative humidity',
  'gov.dslMinCoverageHoursLabel': 'Minimum daily coverage hours (optional)',
  'workbench.missingElements': 'Missing elements',
  'workbench.peakWind': 'Maximum wind speed',
  'workbench.peakRain': 'Maximum hourly rainfall',
  'workbench.totalRain': 'Total precipitation',
  'workbench.meanMoisture': 'Average soil moisture',
  'workbench.lowTemperature': 'Minimum temperature',
  'workbench.highTemperature': 'Maximum temperature',
  'workbench.stageMissing': 'Growth stage unavailable',
  'workbench.riskPendingData': 'Awaiting data',
  'workbench.noRiskTriggered': 'No risk rule triggered',
  'workbench.actionHeat': 'Check field cooling and irrigation measures before drafting advice',
  'workbench.actionRain': 'Check field drainage and moisture protection before drafting advice',
  'workbench.actionWind': 'Check field support and lodging prevention before drafting advice',
  'workbench.actionDrought': 'Check soil moisture and irrigation options before drafting advice',
  'workbench.actionFrost': 'Check frost protection measures before drafting advice',
  'workbench.actionReview': 'Review field conditions and draft advice',
  'workbench.riskConflict': 'Multiple risk rules triggered; review them together',
  'workbench.riskBasis': 'Assessment evidence and sources',
  'workbench.assessmentId': 'Assessment ID',
  'workbench.sixRiskHandoffPrompt': 'Draft an agricultural weather service report for plot {plot} using saved assessment {assessment}, forecast_run_id={run}, growth_record_id={stage}, hours={hours}, trace_id={trace}. Preserve the saved risk findings and human-review markers.',
  'archive.pageTitle': 'Seed-corn archive',
  'archive.pageSubtitle': 'Review plots, growth stages and representative stations',
  'archive.navTitle': 'Seed-corn archive',
  'archive.onlyPending': 'Needs confirmation only',
  'archive.stationPending': 'Station needs confirmation',
  'archive.stationMissing': 'Representative station missing',
  'archive.stageMissing': 'Current growth stage missing',
  'archive.viewRisk': 'View risk assessment',
  'archive.searchStation': 'Search station by name or number',
  'archive.stationUnselected': 'Select a station',
  'archive.unknownStation': 'Previously selected station ({id})',
  'gov.replaySourceSummary': '{station} · {start}–{end} · {total} samples, {valid} valid, {missing} missing',
  'gov.sequenceLoading': 'Loading observations…',
  'gov.sequenceTime': 'Time',
  'gov.sequenceQuality': 'Quality',
  'gov.opAtLeast': ' at least',
  'gov.opAbove': ' above',
  'gov.opAtMost': ' at most',
  'gov.opBelow': ' below',
  'sourcePanel.title': 'Knowledge source',
  'sourcePanel.empty': 'Click a knowledge citation in chat to view its original passage.',
  'sourcePanel.openCitationTitle': 'View original knowledge passage ({id})',
  'sourcePanel.sourceOrg': 'Source organization',
  'sourcePanel.sectionPath': 'Section',
  'sourcePanel.chunkId': 'Chunk ID',
  'sourcePanel.authoritative': 'Authoritative',
  'sourcePanel.unverified': 'Demonstration',
  'sourcePanel.recent': 'Recent citations',
  'gov.opEqual': ' equals',
  'gov.joinAll': ' and ',
  'gov.joinAny': ' or ',
  'gov.summaryHours': ', for at least {hours} hours',
  'gov.summaryDays': ', for at least {days} days',
  'gov.summaryWindow': 'Over {hours} hours, ',
  'gov.fieldTemperatureC': 'Temperature (°C)',
  'gov.fieldTemperatureMaxC': 'Daily max temperature (°C)',
  'gov.fieldTemperatureMinC': 'Daily min temperature (°C)',
  'gov.fieldRelativeHumidityPct': 'Relative humidity (%)',
  'gov.fieldWindSpeedMs': 'Wind speed (m/s)',
  'gov.fieldPrecipitationMm': 'Precipitation (mm)',
  'gov.fieldSoilMoisturePct': 'Soil moisture (%)',
  'gov.fieldSunshineHours': 'Sunshine hours (h)',
  'gov.customRangeInvalid': 'Select valid start and end times with end after start',
  'gov.addPlot': 'Add plot',
  'gov.editPlot': 'Edit',
  'gov.manageStages': 'Growth stages',
  'gov.queryDateLabel': 'Query date',
  'gov.searchPlotsPlaceholder': 'Search plot, town, variety, enterprise, or station',
  'gov.archiveLoading': 'Loading seed-corn archive…',
  'gov.archiveEmpty': 'No matching seed-corn plots found.',
  'gov.colArea': 'Area (mu)',
  'gov.colStation': 'Station',
  'gov.colHarvest': 'Expected harvest',
  'gov.colActions': 'Actions',
  'gov.stageCountBadge': '{count} stages',
  'gov.plotSaved': 'Plot archive saved',
  'gov.plotModalCreateTitle': 'Add seed-corn plot',
  'gov.plotModalEditTitle': 'Edit seed-corn plot',
  'gov.plotIdLabel': 'Plot ID',
  'gov.plotNameLabel': 'Plot name',
  'gov.townLabel': 'Town',
  'gov.villageLabel': 'Village',
  'gov.areaMuLabel': 'Area (mu)',
  'gov.varietyLabel': 'Variety',
  'gov.enterpriseLabel': 'Seed enterprise',
  'gov.sowingDateLabel': 'Sowing date',
  'gov.harvestDateLabel': 'Expected harvest date',
  'gov.primaryStationLabel': 'Primary station ID',
  'gov.sowingRatioLabel': 'Row ratio',
  'gov.femaleParentLabel': 'Female parent',
  'gov.maleParentLabel': 'Male parent',
  'gov.plotIdRequired': 'Plot ID and plot name are required',
  'gov.plotAreaInvalid': 'Area must be a non-negative number',
  'gov.plotHarvestBeforeSowing': 'Expected harvest date cannot be earlier than sowing date',
  'gov.stagesPanelTitle': 'Growth stage schedule — {plot}',
  'gov.addStage': 'Add stage',
  'gov.editStage': 'Edit',
  'gov.stagesLoading': 'Loading growth stages…',
  'gov.stagesEmpty': 'No growth stages recorded for this plot.',
  'gov.stageCodeLabel': 'Stage code',
  'gov.stageNameLabel': 'Stage name',
  'gov.stageStartLabel': 'Start date',
  'gov.stageEndLabel': 'End date',
  'gov.stageSourceLabel': 'Source type',
  'gov.stageReasonLabel': 'Revision reason',
  'gov.stageSaved': 'Growth stage saved',
  'gov.stageRequiredError': 'Stage code, name, start date, and end date are required',
  'gov.stageDateOrderError': 'End date cannot be earlier than start date',
  'gov.stageCustomCode': 'Custom stage',
  'gov.stageEmergence': 'Emergence',
  'gov.stageSeedling': 'Seedling',
  'gov.stageJointing': 'Jointing',
  'gov.stageTasseling': 'Tasseling & silking',
  'gov.stagePollination': 'Pollination',
  'gov.stageFilling': 'Grain filling',
  'gov.stageMaturity': 'Maturity',
  'gov.sourceManualConfirmed': 'Manual confirmed',
  'gov.sourceFieldSurvey': 'Field survey',
  'gov.sourceEstimated': 'Estimated',
  'gov.revisionsTitle': 'Growth stage revision log',
  'gov.revisionsEmpty': 'No growth stage revisions recorded yet.',
  'gov.revActionCreate': 'Created',
  'gov.revActionUpdate': 'Updated',
  'gov.landIdle': 'Off-season',
  'gov.landPlanted': 'In season',
  'gov.tplAdd': 'New template',
  'gov.tplEdit': 'Edit template',
  'gov.tplLoading': 'Loading service templates…',
  'gov.tplEmpty': 'No service product templates configured.',
  'gov.tplSelectHint': 'Select a template on the left to inspect or configure it.',
  'gov.tplReportType': 'Report type',
  'gov.tplStatus': 'Status',
  'gov.tplStatusEffective': 'Effective',
  'gov.tplStatusDraft': 'Draft',
  'gov.tplStatusDisabled': 'Disabled',
  'gov.tplVariablesTitle': 'Variable dictionary',
  'gov.tplVarKey': 'Key',
  'gov.tplVarLabel': 'Label',
  'gov.tplVarDefault': 'Default',
  'gov.tplVarRequired': 'Required',
  'gov.tplVarOptional': 'Optional',
  'gov.tplAddVar': 'Add variable',
  'gov.tplRemove': 'Remove',
  'gov.tplSectionsTitle': 'Report sections',
  'gov.tplSectionCode': 'Section code',
  'gov.tplSectionTitle': 'Section title',
  'gov.tplSectionBody': 'Template body',
  'gov.tplAddSection': 'Add section',
  'gov.tplMoveUp': 'Move up',
  'gov.tplMoveDown': 'Move down',
  'gov.tplPreviewTitle': 'Live render preview',
  'gov.tplPreviewMissing': 'Missing required variables: {fields}',
  'gov.tplPreviewPlaceholder': 'Enter sample value for {field}',
  'gov.tplCreateTitle': 'Create service template',
  'gov.tplIdLabel': 'Template ID (optional)',
  'gov.tplVersionLabel': 'Version',
  'gov.tplNameLabel': 'Template name',
  'gov.tplSaved': 'Service template saved',
  'gov.tplValidationName': 'Template name and report type are required',
  'gov.tplValidationSections': 'Add at least one complete section (code, title, and body)',
  'gov.tplValidationVars': 'Variable keys must be non-empty and unique',
  'gov.tplSectionSummary': '{sections} sections · {required} required',
  'unit.windSpeed': 'm/s',
  'unit.precipitation': 'mm',
  'layer.button': 'Layers',
  'plot.stationShort': 'Station',
  'plot.forecastShort': 'Forecast',
  'plot.riskShort': 'Risk',
  'map.zoomIn': 'Zoom in',
  'map.zoomOut': 'Zoom out',
  'map.resetView': 'Reset view',
  'grid.loadFailed': 'Failed to load forecast grid',
  'grid.windLoadFailed': 'Failed to load wind flow',
  'risk.loadFailed': 'Failed to evaluate plot risks',
  'panel.obsLoadFailed': 'Failed to load station observation series',
  'panel.obsBadge': 'Historical obs',
  'panel.fcstBadge': 'Forecast',
  'layer.sectionBaseMap': 'Map style',
  'layer.sectionMetrics': 'Display metric',
  'layer.sectionOverlays': 'Map layers',
  'layer.sectionGridExtras': 'Forecast grid elements',
  'layer.sectionClipRegion': 'Display boundary',
  'workbench.pullUpDetails': 'Expand chart & assessment',
  'workbench.collapseDetails': 'Collapse panel',
  'workbench.expandSheet': 'Expand height',
  'workbench.restoreSheet': 'Default height',
  'workbench.clearSearch': 'Clear search',
  'legend.stations': 'Stations',
  'legend.plots': 'Plots',
  'panel.collapse': 'Collapse chart',
  'panel.expandChart': 'Expand chart',
  'panel.riskPeak24h': '24h peak',
  'module.placeholderBadge': 'Shell ready',
  'module.placeholderScopeLabel': 'Planned scope:',
  'module.placeholderHint': 'This module shell is reserved in the center workspace while you continue collaborating in the conversation pane on the right.',
  'module.growthMonitor.navTitle': 'Growth monitoring',
  'module.growthMonitor.pageTitle': 'Growth stage monitoring',
  'module.growthMonitor.pageSubtitle': 'Track plot growth stages, development progress, critical-window reminders, and flowering synchronization.',
  'module.growthMonitor.scope': 'Plot growth stages, development progress, critical-stage alerts, flowering synchrony diagnosis',
  'module.disasterAssess.navTitle': 'Disaster assessment',
  'module.disasterAssess.pageTitle': 'Disaster monitoring and assessment',
  'module.disasterAssess.pageSubtitle': 'Monitor spatial risk distribution, threshold triggers, disaster events, and post-disaster impact assessment.',
  'module.disasterAssess.scope': 'Risk distribution, threshold triggers, disaster events, post-disaster impact assessment',
  'module.farmingGuide.navTitle': 'Farming guidance',
  'module.farmingGuide.pageTitle': 'Farming operation guidance',
  'module.farmingGuide.pageSubtitle': 'Provide field operation measures and weather windows across sowing, frost protection, irrigation, detasseling, and harvest.',
  'module.farmingGuide.scope': 'Sowing, frost protection, irrigation, detasseling and pollination, harvest and drying measures and windows',
  'products.tabReview': 'Review & publish',
  'products.tabStageAnalysis': 'Stage analysis & summary',
  'products.tabMaterialGen': 'Material generation',
  'products.tabHistoryArchive': 'Historical archive',
  'products.tabServiceStats': 'Service statistics',
  'products.stageAnalysis.subtitle': 'Periodic production analysis and seasonal agrometeorological summaries.',
  'products.stageAnalysis.scope': 'Stage-by-stage weather review, crop progress analysis, production summary reports',
  'products.materialGen.subtitle': 'Template-driven drafting and assembly of service materials.',
  'products.materialGen.scope': 'Structured bulletin drafting, thematic map assembly, citation binding',
  'products.historyArchive.subtitle': 'Published service product history and version retrieval.',
  'products.historyArchive.scope': 'Historical product lookup, issued versions, export record traceability',
  'products.serviceStats.subtitle': 'Delivery counts, timeliness, and coverage metrics for service products.',
  'products.serviceStats.scope': 'Issuance volume, channel delivery rate, timeliness and review turnaround statistics',
  'config.navTitle': 'Business config',
  'config.pageTitle': 'Business configuration',
  'config.pageSubtitle': 'Manage plot archives, knowledge base, rule thresholds, templates, annual plans, service targets, and channels.',
  'config.tabArchive': 'Plot archive',
  'config.tabKnowledge': 'Knowledge base',
  'config.tabRules': 'Rule thresholds',
  'config.tabTemplates': 'Template config',
  'config.tabAnnualPlan': 'Annual plan',
  'config.tabServiceTargets': 'Service targets',
  'config.tabChannels': 'Channel config',
  'config.annualPlan.subtitle': 'Configure annual seed-corn meteorological service schedules and seasonal milestones.',
  'config.annualPlan.scope': 'Annual service calendar, seasonal task plans, key milestone triggers',
  'config.serviceTargets.subtitle': 'Maintain agricultural enterprises, planting bases, and subscriber recipient lists.',
  'config.serviceTargets.scope': 'Enterprises, base contacts, plot bindings, subscription preferences',
  'config.channels.subtitle': 'Configure service product distribution channels and delivery receipts.',
  'config.channels.scope': 'Portal, SMS, WeCom/WeChat, and batch distribution channel parameters',
  'collab.audienceGroupLabel': 'Target service audience',
  'collab.audienceMeteorology': 'Meteorology',
  'collab.audienceAgriculture': 'Agriculture dept',
  'collab.audienceGrower': 'Growers & enterprises',
  'collab.pinnedContextLabel': 'Locked: {label}',
  'collab.candidateContextLabel': 'Viewing: {label}',
  'collab.globalContextLabel': 'Global Q&A (no locked object)',
  'collab.attachCandidate': 'Bind to turn',
  'collab.dismissCandidate': 'Dismiss current page hint',
  'collab.unbindContext': 'Unbind locked context',
  'collab.switchToCurrentPage': 'Switch to current page: {label}',
  'collab.quickProductCheck': 'Check draft vs facts',
  'collab.quickProductCheckPrompt': 'Check whether the current product section matches the recorded assessment facts, rule thresholds, and review markers.',
  'collab.quickProductGrower': 'Rewrite for growers',
  'collab.quickProductGrowerPrompt': 'Rewrite this section for growers and seed enterprises with clear conclusion, actions, and time window using propose_product_section_patch.',
  'collab.quickProductDeriveAgri': 'Derive agriculture edition',
  'collab.quickProductDeriveAgriPrompt': 'Derive an agriculture-department decision edition from this source product using generate_service_product_draft while preserving all same-source facts.',
  'collab.quickWeatherExplain': 'Explain current view',
  'collab.quickWeatherExplainPrompt': 'Summarize the key meteorological signals and seed-corn impact for this object.',
  'collab.quickWeatherDraft': 'Draft bulletin from view',
  'collab.quickWeatherDraftPrompt': 'Draft an agricultural weather bulletin based on this object and its latest risk assessment.',
  'proposal.cardTitle': 'AI section edit proposal',
  'proposal.metaSummary': '{id} · lock {lock} · {status}',
  'proposal.statusPending': 'Pending review',
  'proposal.statusStaged': 'Adopted (unsaved)',
  'proposal.statusSaved': 'Saved · v{version}',
  'proposal.statusRejected': 'Rejected',
  'proposal.statusStale': 'Stale',
  'proposal.openInReview': 'Compare in review workbench',
  'proposal.reject': 'Reject',
  'proposal.stageToEditor': 'Adopt into editor (unsaved)',
  'proposal.overwriteLocalAndStage': 'Discard local edit & adopt',
  'proposal.forceAdoptWithoutBaseline': 'Confirm overwrite without baseline',
  'proposal.copySuggestion': 'Copy suggestion',
  'proposal.copied': 'Copied',
  'proposal.currentEditorLabel': 'Current editor text',
  'proposal.aiSuggestedLabel': 'AI proposed text',
  'proposal.localConflictWarn': 'Local unsaved edits changed after this proposal was requested. Compare carefully before overwriting.',
  'proposal.missingBaselineWarn': 'This proposal does not carry a verified text baseline digest. Ordinary one-click adoption is disabled; compare carefully before overwriting.',
  'proposal.staleWarn': 'Server version or status changed since this proposal was generated. One-click adoption is disabled.',
  'proposal.stagedNotice': 'Adopted into the local editor (not saved yet). Click Save draft to commit.',
  'proposal.savedNotice': 'Committed in product version v{version} (lock {lock}).',
  'products.aiPolish': 'AI polish',
  'products.aiFactCheck': 'AI fact check',
  'products.aiGrowerTone': 'Grower tone',
  'products.aiPolishPrompt': 'Polish this section for clarity and propose the revision via propose_product_section_patch without altering meteorological facts.',
  'products.aiFactCheckPrompt': 'Verify this section against the saved assessment facts, rule thresholds, and citations, then point out any discrepancy.',
  'products.aiGrowerTonePrompt': 'Rewrite this section in concise grower-friendly tone (conclusion + action + time window) and propose it via propose_product_section_patch.',
  'products.deriveAgriculture': 'Derive agriculture edition',
  'products.deriveGrower': 'Derive grower edition',
  'products.derivePrompt': 'Derive a {audience} edition from source product {sourceId} via generate_service_product_draft (pass source_product_id="{sourceId}" and audience="{audienceCode}"), keeping all same-source assessments, maps, and citations unchanged.',
  'products.derivedFrom': 'Derived from {id}',
  'products.localDraftRecovered': 'Restored unsaved local edits ({count} staged AI proposal(s)). Review and click Save draft, or discard local edits.',
  'products.localDraftStale': 'Found an unsaved local draft from an older server version (lock {lock}). Server content is kept; discard the old draft when ready.',
  'products.discardLocalDraft': 'Discard local draft',
  'products.remoteUpdatedBanner': 'A newer server version (lock {lock}) is available while you have unsaved edits.',
  'products.reloadServerVersion': 'Reload server version',
  'products.unsavedBadge': 'Unsaved local edits',
}

/** Chinese agricultural scene messages. */
export const zh: Record<SceneKey, string> = {
  'analysis.loading': '正在整理分析结果…',
  'analysis.unavailable': '分析结果暂不可用',
  'analysis.csv': '下载 CSV',
  'analysis.png': '保存图表 PNG',
  'analysis.chart': '分析图表',
  'analysis.table': '分析表格',
  'analysis.map': '地图',
  'analysis.locate': '定位',
  'analysis.missing': '缺测',
  'analysis.empty': '没有匹配记录',
  'analysis.pages': '表格分页',
  'analysis.previous': '上一页',
  'analysis.next': '下一页',
  'analysis.sources': '来源与限制',
  'delivery.latest': '下载服务端当前版本，审核与签发请在产品工作台完成',
  'delivery.previewUnavailable': '当前记录未包含正文，可下载查看当前文档',
  'delivery.word': '下载当前 Word',
  'delivery.pdf': '下载当前 PDF',
  'delivery.busy': '正在导出…',
  'delivery.failed': '导出失败，请重试',
  'delivery.retry': '重试',
  'delivery.preview': '预览草稿',
  'delivery.review': '草稿 · 待人工审核',
  'delivery.unavailable': '产品结果暂不可用',
  'delivery.workbench': '打开产品工作台',
  'plot.search': '搜索地块、区域或企业', 'plot.noMatches': '没有匹配的地块',
  'plot.location': '位置', 'plot.area': '面积', 'plot.mu': '亩', 'plot.crop': '作物', 'plot.station': '关联站点', 'plot.enterprise': '所属企业',
  'plot.stationAction': '查看关联站点', 'plot.forecastAction': '查看预报', 'plot.riskAction': '查询适用风险',
  'plot.stationPrompt': '先调用 get_plot_details 查询地块 {plot}，再调用 get_station_observations 查看其关联站点 {station} 的实况。',
  'plot.forecastPrompt': '先调用 get_plot_details 查询地块 {plot}，再调用 get_weather_forecast 查询未来72小时预报。',
  'plot.riskPrompt': '请调用 evaluate_agri_risk 对地块 {plot} 开展未来72小时六类灾害风险研判，并附带生成正式气象专题图，说明命中规则、依据与演示阈值属性。',
  'case.loading': '正在查询案例…', 'case.failed': '案例查询失败', 'case.unavailable': '案例详情不可用',
  'case.searchTitle': '历史案例', 'case.mock': '模拟资料', 'case.empty': '没有找到匹配案例',
  'case.matches': '匹配条件', 'case.noFilters': '未指定', 'case.missing': '缺失信息',
  'case.noneRecorded': '未列出', 'case.viewEvidence': '查看引用', 'case.source': '原文', 'case.fullText': '查看全文',
  'case.stagePollination': '抽雄吐丝期', 'case.stageSeedling': '苗期', 'case.stageFilling': '灌浆期', 'case.stageMaturity': '成熟期',
  'case.hazardHeat': '高温', 'case.hazardCold': '低温', 'case.hazardWindRain': '风雨倒伏',
  'case.weather': '天气汇总', 'case.maximum': '最高气温', 'case.minimum': '最低气温', 'case.duration': '过程时长', 'case.soil': '土壤水分', 'case.wind': '最大风速', 'case.rain': '降水量', 'case.classification': '阶段 / 灾种',
  'case.period': '过程时间', 'case.parents': '父本 / 母本进程', 'case.unknown': '未知', 'case.impact': '现场影响',
  'case.recommended': '建议措施', 'case.executed': '实际执行', 'case.outcome': '后续效果', 'case.limitations': '适用限制',
  'row.title': '场景',
  'row.weatherTitle': '气象',
  'row.unknown': '未知操作',
  'panel.title': '地图',
  'panel.guideDescription': '在地图上查看农业气象站和地块，并结合对话查看气象图表',
  'panel.leafletMissing': '地图加载失败，请刷新页面或检查本地 Leaflet 文件是否完整',
  'panel.status': '最近：',
  'panel.idle': '空闲',
  'panel.weatherTitle': '气象图表',
  'panel.noData': '暂无图表数据。',
  'panel.offline': '该站设备离线，暂无观测数据。',
  'panel.close': '关闭',
  'panel.expand': '展开 / 折叠',
  'panel.reopenChart': '展开气象图表',
  'panel.analyze': '深入分析',
  'panel.analyzing': '分析中…',
  'panel.analyzeFailed': '未能连接会话。',
  'panel.analyzePrompt': '分析 {station} 过去24小时的{metrics}情况，并给出农事建议。',
  'panel.metricSeparator': '、',
  'panel.noteLabel': '分析',
  'panel.simulatedData': '模拟数据',
  'panel.ruleVersion': '规则版本',
  'panel.observedAt': '观测时间',
  'panel.snapshotAt': '总览模拟时刻',
  'panel.observationRange': '观测时段',
  'panel.queryRange': '查询时段（起始不含，结束包含）',
  'panel.forecastIssuedAt': '预报起报时间',
  'panel.visibleMetrics': '显示指标',
  'panel.riskSummary': '站点风险摘要',
  'panel.noRisk': '本时段未触发演示阈值。',
  'panel.threshold': '阈值',
  'panel.maximum': '时段最大值',
  'panel.minimum': '时段最小值',
  'panel.triggeredAt': '触发时间',
  'panel.demoDisclaimer': '本结果基于模拟数据和演示规则，仅用于系统功能测试。',
  'panel.dataReady': '场景数据已就绪',
  'panel.stateUpdating': '正在更新看板…',
  'panel.stateUpdateFailed': '看板更新失败，请重试。',
  'panel.reportTitle': '气象服务专报初稿',
  'panel.reportMock': '模拟数据',
  'panel.reportReview': '需人工审核',
  'panel.reportIssuedAt': '起报时间',
  'panel.reportWindow': '预报时效',
  'panel.reportSources': '数据与规则来源',
  'panel.reportInvalid': '专报结果不完整，无法展示',
  'panel.stationLegend': '站点状态',
  'status.normal': '正常',
  'status.warning': '预警',
  'status.danger': '危险',
  'status.offline': '离线',
  'status.no_data': '暂无数据',
  'baseMap.label': '底图',
  'baseMap.satellite': '卫星影像',
  'baseMap.street': '街道地图',
  'baseMap.dark': '深色地图',
  'baseMap.terrain': '地形图',
  'metric.temperature': '气温',
  'metric.humidity': '相对湿度',
  'metric.windSpeed': '风速',
  'metric.precipitation': '降水量',
  'metric.soilMoisture': '土壤湿度',
  'table.station': '站点',
  'table.type': '异常类型',
  'table.current': '当前值',
  'table.threshold': '阈值',
  'table.time': '时间',
  'workbench.navTitle': '气象看板',
  'risk.pending': '尚未评估',
  'grid.coordinates': '东经 {longitude}°，北纬 {latitude}°',
  'workbench.mapDetails': '数据详情与趋势',
  'workbench.pageTitle': '气象看板',
  'workbench.pageSubtitle': '实况、墒情、预报、历史及常年对比。',
  'workbench.modeObservations': '实况监测',
  'workbench.modeForecast': '预报趋势',
  'workbench.modeComparison': '多站对比',
  'workbench.modeKnowledge': '知识库管理',
  'knowledge.navTitle': '知识库管理',
  'knowledge.pageTitle': '制种知识规程库',
  'knowledge.pageSubtitle': '按七类知识组织制种玉米规程、建议与案例，标注适用生育期、区域与产季时效',
  'knowledge.unavailable': '知识库管理服务暂未连接，请先启动后端服务',
  'knowledge.upload': '上传资料',
  'knowledge.purgeExpired': '清理过期资料',
  'knowledge.purging': '清理中…',
  'knowledge.purgeResult': '已清理 {docs} 份过期资料的检索记录',
  'knowledge.refresh': '刷新',
  'knowledge.kpiTotal': '资料总数',
  'knowledge.kpiSearchable': '已启用',
  'knowledge.kpiPendingReview': '待审核',
  'knowledge.kpiProcessing': '整理中',
  'knowledge.kpiDisabledExpired': '已下架 / 过期',
  'knowledge.kpiActiveVectors': '可检索段落',
  'knowledge.searchPlaceholder': '搜索资料标题、文件名或来源',
  'knowledge.filterCategoryAll': '全部分类',
  'knowledge.filterReviewAll': '全部审核状态',
  'knowledge.filterLifecycleAll': '全部状态',
  'knowledge.filterExpiredOnly': '仅看已过期',
  'knowledge.catMaterial': '资料与规程',
  'knowledge.catRule': '灾害指标规则',
  'knowledge.catGrowthAdvice': '生育期农事建议',
  'knowledge.catCase': '历史案例',
  'knowledge.catExpertExp': '专家经验',
  'knowledge.catTemplate': '服务产品模板',
  'knowledge.catIndicator': '试验指标成果',
  'knowledge.statusSearchable': '已启用',
  'knowledge.statusPendingReview': '待审核',
  'knowledge.statusApproved': '已通过',
  'knowledge.statusRejected': '已退回',
  'knowledge.statusDisabled': '已下架',
  'knowledge.statusDeleted': '已下架',
  'knowledge.statusExpired': '已过期',
  'knowledge.statusQueued': '等待整理',
  'knowledge.statusParsing': '读取文档',
  'knowledge.statusChunking': '拆分段落',
  'knowledge.statusEmbedding': '建立检索索引',
  'knowledge.statusCompleted': '整理完成',
  'knowledge.statusFailed': '整理失败',
  'knowledge.emptyDocs': '还没有上传资料，点击右上角“上传资料”即可导入 Word、PDF 或文本文件。',
  'knowledge.selectDocHint': '请在左侧选择一份资料，查看详情、核对拆分内容或审核启用。',
  'knowledge.tabOverview': '资料详情',
  'knowledge.tabChunks': '拆分内容',
  'knowledge.tabRetrieve': '试搜验证',
  'knowledge.chunksCount': '段落',
  'knowledge.vectorsCount': '已入库',
  'knowledge.pipelineTitle': '资料整理详情',
  'knowledge.pipelineProgress': '整理进度',
  'knowledge.pipelineWarnings': '系统提醒',
  'knowledge.pipelineReprocess': '重新整理',
  'knowledge.pipelineReprocessing': '重新整理中…',
  'knowledge.chunkSizeLabel': '每段目标字数',
  'knowledge.chunkOverlapLabel': '段间重叠字数',
  'knowledge.reviewTitle': '审核备注',
  'knowledge.reviewCommentPlaceholder': '填写审核备注或退回原因（可选）',
  'knowledge.reviewApprove': '通过并启用',
  'knowledge.reviewReject': '退回',
  'knowledge.reviewLogsTitle': '操作记录',
  'knowledge.reviewLogsEmpty': '暂无操作记录。',
  'knowledge.actionDisable': '下架资料',
  'knowledge.actionSoftDelete': '下架资料',
  'knowledge.disableModalTitle': '确认下架这份资料？',
  'knowledge.disableModalDesc': '下架后，智能体将立即不再引用这份资料；原文件和历史记录仍会保留，后续需要时可以重新整理启用。',
  'knowledge.disableReasonPlaceholder': '填写下架原因（例如：资料已过期、已有新版规程）',
  'knowledge.disableConfirm': '确认下架',
  'knowledge.cancel': '取消',
  'knowledge.metaTitle': '基本信息与有效期',
  'knowledge.metaSourceOrg': '来源单位',
  'knowledge.metaValidFrom': '生效时间',
  'knowledge.metaValidTo': '过期时间',
  'knowledge.metaSave': '保存修改',
  'knowledge.metaSaving': '保存中…',
  'knowledge.metaSaved': '信息已保存',
  'knowledge.uploadModalTitle': '上传资料',
  'knowledge.uploadFileLabel': '选择文件（支持 Word / PDF / Markdown / 文本）',
  'knowledge.uploadFileHint': '上传后系统会自动读取并拆分内容，整理完成后核对无误点击“通过并启用”即可给智能体使用。',
  'knowledge.uploadTitleLabel': '资料标题',
  'knowledge.uploadCategoryLabel': '资料分类',
  'knowledge.uploadSourceOrgLabel': '来源单位',
  'knowledge.uploadGrowthLabel': '适用生育期（逗号分隔，可选）',
  'knowledge.uploadHazardLabel': '适用灾种（逗号分隔，可选）',
  'knowledge.uploadSubmit': '开始上传',
  'knowledge.uploadSubmitting': '上传中…',
  'knowledge.uploadFileRequired': '请先选择要上传的文件',
  'knowledge.uploadFileTooLarge': '文件大小不能超过 30 MB',
  'knowledge.chunksLevelChild': '按段落查看',
  'knowledge.chunksLevelParent': '按章节查看',
  'knowledge.chunksTypeTable': '表格',
  'knowledge.chunksTypeText': '正文',
  'knowledge.chunksTypeParent': '完整章节',
  'knowledge.chunksVectorReady': '可检索',
  'knowledge.chunksVectorCleared': '已下架',
  'knowledge.chunksEmpty': '当前资料暂无拆分内容。',
  'knowledge.chunksPageInfo': '第 {page} / {totalPages} 页 · 共 {total} 条',
  'knowledge.chunksPrev': '上一页',
  'knowledge.chunksNext': '下一页',
  'knowledge.chunksPageLabel': '第',
  'knowledge.retrieveTitle': '试搜验证（模拟智能体查资料）',
  'knowledge.retrievePlaceholder': '输入一个业务问题，看看智能体能否准确翻到刚启用的资料',
  'knowledge.retrieveAction': '试搜',
  'knowledge.retrieveRunning': '搜索中…',
  'knowledge.retrieveEmpty': '没有找到匹配的已启用资料。',
  'knowledge.retrieveSummary': '共找到 {returned} 条相关内容（耗时 {ms} ms）',
  'knowledge.retrieveShowParent': '查看完整章节',
  'knowledge.retrieveHideParent': '收起完整章节',
  'knowledge.retrieveParentLabel': '所在章节全文',
  'knowledge.retrieveRelatedCondition': '关联条件说明',
  'knowledge.retrieveRelatedTable': '关联参考表格',
  'knowledge.importedNoReprocess': '该资料为批量导入的文献提取稿，保留了已核对的父子片段关联，需通过文献导入流程更新，不支持重新切块整理',
  'knowledge.loadFailed': '无法加载资料列表',
  'knowledge.actionFailed': '操作失败，请稍后重试',
  'knowledge.stageDuration': '{ms} ms',
  'knowledge.stageChunkStats': '共 {parents} 个章节 / {children} 个段落',
  'knowledge.stageVectorStats': '已建立 {vectors} 条索引',
  'knowledge.retrieveTopK': '前 {k} 条',
  'knowledge.retrieveDenseScore': '语义 {score}',
  'knowledge.retrieveSparseScore': '关键词 {score}',
  'knowledge.retrieveFinalScore': '综合 {score}',
  'knowledge.filterQuickAll': '全部',
  'knowledge.filterQuickActive': '已启用',
  'knowledge.filterQuickPending': '待审核',
  'knowledge.filterQuickInactive': '已下架 / 过期',
  'knowledge.docParagraphSummary': '{category} · 共 {count} 段',
  'knowledge.uploadAdvancedToggle': '高级选项（标签与分段设置）',
  'knowledge.pipelineToggleShow': '查看整理详情与高级设置',
  'knowledge.pipelineToggleHide': '收起整理详情',
  'knowledge.retrieveMatchPct': '匹配度 {pct}%',
  'knowledge.actionApproveLog': '通过并启用',
  'knowledge.actionRejectLog': '退回',
  'knowledge.actionDisableLog': '下架资料',
  'knowledge.actionRestoreLog': '重新整理',
  'knowledge.actionPurgeLog': '过期清理',
  'knowledge.filterQuickDisabled': '已下架',
  'knowledge.filterQuickExpired': '已过期',
  'knowledge.tabIndexes': '索引版本',
  'knowledge.actionRestore': '恢复并重新整理',
  'knowledge.authoritativeBadge': '权威依据',
  'knowledge.validUntil': '有效期至',
  'knowledge.validityWindow': '适用产季',
  'knowledge.validityPermanent': '长期有效',
  'knowledge.duplicateNotice': '检测到重复文件内容（与 {id} 一致）',
  'knowledge.disabledInfo': '下架原因：{reason}',
  'knowledge.metaAuthorityNote': '权威说明',
  'knowledge.metaAuthoritative': '标记为权威依据',
  'knowledge.metaAreaScope': '适用区域（逗号分隔）',
  'knowledge.metaGrowthScope': '适用生育期（逗号分隔）',
  'knowledge.metaHazardType': '适用灾种（逗号分隔）',
  'knowledge.metaFileSize': '文件大小',
  'knowledge.metaCreatedBy': '上传人',
  'knowledge.metaIndexVersion': '索引版本',
  'knowledge.jobHistoryTitle': '历史整理记录',
  'knowledge.retrieveFilterStages': '限定生育期（逗号分隔）',
  'knowledge.retrieveFilterHazards': '限定灾种（逗号分隔）',
  'knowledge.retrieveFilterRegions': '限定区域（逗号分隔）',
  'knowledge.retrieveFilterIndexVersion': '指定索引版本（可选，如 v2）',
  'knowledge.indexTitle': '检索索引版本管理',
  'knowledge.indexActiveLabel': '当前生效版本',
  'knowledge.indexLoading': '正在加载索引版本…',
  'knowledge.indexEmpty': '暂无索引版本记录',
  'knowledge.indexRebuild': '全量重建新版本',
  'knowledge.indexRebuilding': '重建中…',
  'knowledge.indexTargetVersion': '目标版本号（如 v2）',
  'knowledge.indexNotes': '版本说明（可选）',
  'knowledge.indexVersionRequired': '请输入目标版本号',
  'knowledge.indexRebuildOk': '索引版本 {version} 重建完成（待灰度评测）',
  'knowledge.indexActivate': '切换生效',
  'knowledge.indexActivating': '切换中…',
  'knowledge.indexActivateOk': '已平滑切换生效索引为 {version}',
  'knowledge.indexRollback': '回退上一版本',
  'knowledge.indexRollbackOk': '已回退生效索引至 {version}',
  'knowledge.indexCanaryOpen': '灰度评测',
  'knowledge.indexCanaryRun': '执行评测',
  'knowledge.indexCanaryRunning': '评测中…',
  'knowledge.indexCanaryQueries': '评测问题列表（每行一条）',
  'knowledge.indexCanaryRequired': '请至少输入一条评测问题',
  'knowledge.indexCanarySummary': '基线 {baseline} · 命中率 {hitRate} · 平均耗时 {ms} ms',
  'knowledge.indexStatusActive': '生效中',
  'knowledge.indexStatusCanary': '待灰度',
  'knowledge.indexStatusBuilding': '构建中',
  'knowledge.indexStatusArchived': '已归档',
  'knowledge.indexStatusRolledBack': '已回退',
  'knowledge.indexStatusFailed': '失败',
  'knowledge.indexStats': '{vectors} 条向量 · {docs} 份资料',
  'knowledge.indexParent': '基线父版本：{version}',
  'knowledge.indexQuota': '推理配额：{details}',
  'workbench.refresh': '刷新数据',
  'workbench.exportCsv': '导出 CSV',
  'workbench.retry': '重试',
  'workbench.loading': '正在加载气象站点与地块目录…',
  'workbench.loadFailed': '无法连接农业气象服务加载站点和地块目录',
  'workbench.queryFailed': '气象数据请求失败，请检查业务服务后重试',
  'workbench.kpiOnline': '在线站点',
  'workbench.kpiOffline': '离线 / 无数据',
  'workbench.kpiAlerts': '异常预警站',
  'workbench.kpiPlots': '制种示范地块',
  'workbench.kpiSnapshot': '最新快照时刻',
  'workbench.searchStations': '搜索站点名称或编号',
  'workbench.searchPlots': '搜索地块、乡镇或企业',
  'workbench.filterAll': '全部',
  'workbench.filterOnline': '在线',
  'workbench.filterAlert': '告警',
  'workbench.filterOffline': '离线',
  'workbench.emptyStations': '没有符合条件的站点。',
  'workbench.emptyPlots': '没有符合条件的地块。',
  'workbench.windowLabel': '时段',
  'workbench.window24h': '近 24 小时',
  'workbench.window48h': '未来 48 小时',
  'workbench.window72h': '未来 72 小时',
  'workbench.window7d': '近 7 天',
  'workbench.layoutOverlay': '叠加对比',
  'workbench.layoutSplit': '分图展示',
  'workbench.compareHint': '请在左侧勾选至少 2 个在线站点，在同一时间轴和单位下进行对比。',
  'workbench.compareSelected': '已选站点',
  'workbench.statsMax': '时段最高值',
  'workbench.statsMin': '时段最低值',
  'workbench.statsRainSum': '时段累计降水',
  'workbench.statsCompleteness': '有效样本完整度',
  'workbench.statsComplete': '完整',
  'workbench.statsIncomplete': '存在缺测或异常',
  'workbench.growthStage': '当前生育期',
  'workbench.forecastRun': '预报批次',
  'workbench.validRange': '有效时段',
  'workbench.riskAuto': '按生育期自动匹配',
  'workbench.riskHeat': '高温热害',
  'workbench.riskCold': '低温冷害',
  'workbench.riskWindRain': '风雨倒伏',
  'workbench.riskPlannedRain': '连阴雨',
  'workbench.riskPlannedHeavyRain': '暴雨',
  'workbench.riskPlannedDrought': '干旱',
  'workbench.riskPlannedTag': '待接入规则',
  'workbench.riskLevelHigh': '高风险',
  'workbench.riskLevelModerate': '中风险',
  'workbench.riskLevelLow': '低风险',
  'workbench.riskRunAction': '重新研判',
  'workbench.riskAssessing': '研判中…',
  'workbench.riskRuleIds': '命中规则',
  'workbench.riskAuthority': '规则属性',
  'workbench.riskDuration': '持续时长',
  'workbench.riskWindow': '触发时段',
  'workbench.matchedValue': '命中值',
  'workbench.windowMetrics': '时段要素概览',
  'workbench.riskHoursUnit': '小时',
  'workbench.riskEvidence': '可追溯依据',
  'workbench.riskChartTitle': '同源预报曲线与规则阈值',
  'workbench.riskTraceId': '追溯编号',
  'workbench.riskThresholdHeading': '触发阈值条件',
  'workbench.handoffReport': '带结果去对话生成专报',
  'workbench.handoffPrompt': '请基于已完成的确定性研判结果，为地块 {plot} 生成农业气象服务专报初稿（forecast_run_id={run}，growth_record_id={stage}，hours={hours}，trace_id={trace}），严格保留服务端风险结论、数据来源和人工审核标识。',
  'workbench.realData': '实测业务数据',
  'workbench.datasetVersion': '数据版本',
  'workbench.noReadings': '该时段内暂无有效数据。',
  'workbench.csvTime': '时间',
  'workbench.csvStation': '站点',
  'workbench.csvQuality': '质量标记',
  'workbench.csvStatus': '状态',
  'workbench.csvLeadHours': '预报时效(h)',
  'workbench.warningsTitle': '官方气象灾害预警信号',
  'workbench.warningOfficial': '官方预警',
  'workbench.warningDemo': '演示样例',
  'workbench.forecastSourceLabel': '数据源',
  'workbench.forecastSourceGrid': '本地网格预报',
  'workbench.forecastSourceMock': '演示场景预报',
  'workbench.forecastStep': '步长',
  'workbench.productRuns': '各要素起报',
  'workbench.precipitationProduct': '降水累计时段',
  'workbench.missingProducts': '缺少批次',
  'workbench.windowCustom': '自定义时段',
  'workbench.customStart': '开始',
  'workbench.customEnd': '结束',
  'workbench.applyCustomRange': '查询',
  'workbench.freshnessDelayed': '数据延迟',
  'workbench.freshnessExpired': '数据已过期',
  'workbench.stationRelationPending': '代表站待确认',
  'workbench.stationRelationConfirmed': '代表站已确认',
  'workbench.stationRelationConfirmAction': '确认代表站',
  'workbench.unassignedTown': '未分配乡镇',
  'workbench.forecastThresholdNote': '虚线为当前生效规则中适用本地块生育期的参考阈值，非触发告警',
  'situation.warnings': '生效预警',
  'situation.highRiskBases': '高风险基地',
  'situation.pendingReview': '待审提醒',
  'situation.liveStations': '在线自动站',
  'layer.controls': '图层控制',
  'layer.stations': '自动站实况',
  'layer.parcels': '制种基地',
  'layer.grid': '预报网格',
  'layer.observationGrid': '逐小时实况网格',
  'grid.observationUnavailable': '该时刻暂无实况网格或加载失败',
  'grid.forecastUnavailable': '暂无当前时间之后的预报数据',
  'layer.gridTem': '气温',
  'layer.gridTemMax': '最高温(12h)',
  'layer.gridTemMin': '最低温(12h)',
  'layer.gridPre': '降水(3h)',
  'layer.gridPre12': '降水(12h)',
  'layer.gridWin': '风速',
  'layer.gridRhu': '相对湿度',
  'layer.gridVis': '能见度',
  'layer.gridValues': '网格数值',
  'layer.windField': '风流场',
  'layer.clipNingxia': '宁夏全区',
  'layer.clipWuzhong': '吴忠市',
  'layer.risk': '灾害风险',
  'layer.riskHigh': '高风险',
  'layer.riskModerate': '中风险',
  'layer.riskLow': '低/无风险',
  'layer.riskPending': '待补数',
  'layer.warnings': '官方预警',
  'warnings.title': '官方气象预警',
  'warnings.empty': '当前无生效的官方气象预警。',
  'warnings.official': '官方信号',
  'warnings.demo': '模拟演示',
  'grid.obsHint': '预报网格仅在预报时段叠加显示',
  'grid.resetFilter': '全部',
  'timeline.label': '统一时空时间轴',
  'timeline.previous': '上一个时次',
  'timeline.next': '下一个时次',
  'timeline.play': '播放',
  'timeline.pause': '暂停',
  'timeline.observation': '实况',
  'timeline.forecast': '预报',
  'timeline.empty': '暂无时间轴节点',
  'card.riskTitle': '农业气象灾害风险研判',
  'card.mapTitle': '规范气象专题图',
  'card.loadingImage': '正在通过服务端鉴权加载高清图…',
  'card.imageError': '专题图预览加载失败',
  'card.downloadPng': '下载 PNG',
  'card.switchEnterprise': '切换企业群风格',
  'card.switchOfficial': '切换正式专报风格',
  'card.draftWithMap': '带此图生成专报草稿',
  'card.draftWithMapPrompt': '请基于专题图 {artifactId} 生成农业气象专报草稿。调用 generate_service_product_draft 时将该编号传入 map_artifact_ids，沿用专题图所关联的评估和覆盖范围。',
  'card.conflictBadge': '多规则冲突',
  'card.missingDataBadge': '关键要素缺测待核',
  'card.viewAnchor': '核查知识原文',
  'card.anchorTitle': '已二次鉴权的知识原文锚点',
  'card.anchorVerified': '二次鉴权通过',
  'card.anchorLoading': '正在校验原文访问权限…',
  'card.anchorFailed': '原文锚点核查失败或无权限',
  'card.escalateManual': '转人工专家复核',
  'card.escalatedReceipt': '已生成人工工单',
  'card.feedbackHelpful': '准确有用',
  'card.feedbackInaccurate': '反馈偏差',
  'card.feedbackDone': '反馈已记录',
  'products.navTitle': '服务产品管理',
  'products.pageTitle': '服务产品管理',
  'products.pageSubtitle': '阶段分析与生产总结、材料生成、审签发布、历史档案和服务统计。',
  'products.filterStatus': '按状态筛选',
  'products.versionNumber': '第 {number} 版',
  'products.statusAll': '全部状态',
  'products.statusDraft': '草稿',
  'products.statusPending': '待审核',
  'products.statusReturned': '已退回',
  'products.statusApproved': '已签发',
  'products.statusPublished': '已发布',
  'products.statusVoided': '已作废',
  'products.empty': '暂无服务产品记录。',
  'products.selectHint': '请选择左侧服务产品查看详情。',
  'products.colFacts': '研判依据与附图',
  'products.colKnowledge': '知识原文',
  'products.colContent': '产品正文',
  'products.noCitations': '暂无挂载的知识原文引用。',
  'products.diffTitle': '修订对照',
  'products.commentPlaceholder': '请输入审核意见、退回说明或作废原因…',
  'products.saveDraft': '保存人工编辑',
  'products.submitReview': '提交审核',
  'products.returnDraft': '退回修改',
  'products.approve': '人工签发冻结',
  'products.publish': '正式发布',
  'products.void': '更正作废',
  'products.exportDocx': '下载 Word',
  'products.exportPdf': '下载 PDF',
  'products.loadFailed': '加载服务产品列表失败',
  'products.actionFailed': '产品流转操作失败',
  'delivery.openProduct': '打开产品审核台',
  'card.draftWithRisk': '基于此次研判生成专报草稿',
  'card.draftWithRiskPrompt': '请基于已保存的评估 {assessmentId} 生成农业气象专报草稿。调用 generate_service_product_draft 时传入这一评估编号 assessment_id，沿用已保存的研判事实和依据。',
  'card.draftFailed': '草稿请求发送失败，请重试',
  'products.loading': '正在加载服务产品…',
  'products.loadingDetail': '正在加载产品详情…',
  'products.detailFailed': '加载该产品失败，请刷新重试',
  'products.mapFailed': '附图加载失败',
  'products.mapCaption': '专题图 {id}',
  'products.unknown': '未记录',
  'products.noFacts': '此版本未保存研判依据。',
  'products.factUnavailable': '此版本关联评估 {id}，草稿未保存研判明细。',
  'products.factOutcome': '评估 {id} 的结论为{outcome}。',
  'products.factPlot': '研判对象为地块 {plot}。',
  'products.factMaxTemp': '记录的最高气温为 {value} °C。',
  'products.factWindow': '本次研判覆盖 {start} 至 {end}。',
  'products.factStage': '当前生育期为 {stage}。',
  'products.factRun': '预报依据来自批次 {run}。',
  'products.factMissing': '资料缺测项为 {fields}。',
  'products.factConflict': '规则结果存在冲突，需要人工核对。',
  'products.factDemo': '该研判采用未经审定的演示阈值。',
  'products.factUnassessed': '地块 {plots} 尚未完成评估。',
  'products.riskCritical': '极高风险',
  'products.riskNone': '无明显风险',
  'products.riskConfirmed': '人工复核已确认原计算结论。',
  'products.riskOverridden': '人工复核将结论调整为{level}。',
  'products.riskRejected': '人工复核已驳回原计算结论。',
  'products.saveBeforeReview': '请保存正文修改后再提交审核',
  'products.beforeEdit': '原稿',
  'products.afterEdit': '定稿',
  'gov.tabKnowledge': '知识规程',
  'gov.tabArchive': '制种档案与生育期 Excel',
  'gov.tabRules': '六类规则启停与回放',
  'gov.tabTemplates': '五类模板配置',
  'gov.excelTemplate': '下载 Excel 模板',
  'gov.excelExport': '批量导出 Excel',
  'gov.excelImport': '上传 Excel 批量导入',
  'gov.importOk': '批量导入成功（地块/生育期）',
  'gov.importBlocked': '批量导入校验未通过，已阻断入库',
  'gov.loadFailed': '加载治理中心数据失败',
  'gov.colPlot': '制种地块',
  'gov.colVariety': '品种',
  'gov.colParents': '父母本与行比',
  'gov.colSowing': '播期',
  'gov.colStage': '当前生育期',
  'gov.ruleEnable': '启用规则',
  'gov.ruleDisable': '停用规则',
  'gov.ruleReplay': '回放',
  'gov.replayResult': '回放结果',
  'gov.tplRequired': '必填变量',
  'gov.paramDemonstration': '模拟演示阈值 · 未经业务核验',
  'gov.paramVerified': '阈值已核验',
  'gov.applicableStages': '适用生育期',
  'gov.viewThresholds': '查看阈值 DSL',
  'gov.replaySource': '回放数据源（真实历史序列）',
  'gov.loadSequence': '加载真实序列',
  'gov.sequenceRows': '序列行数',
  'gov.sequenceRange': '时间范围',
  'gov.editSequence': '编辑序列（JSON）',
  'gov.replayNeedsSequence': '请先加载真实序列',
  'gov.sequenceInvalid': '序列 JSON 解析失败',
  'gov.replayStatusTriggered': '已触发',
  'gov.replayStatusNotTriggered': '未触发',
  'gov.replayStatusInsufficient': '数据不足',
  'gov.actionFailed': '操作失败',
  'gov.stationLabel': '站点',
  'gov.ruleVersion': '版本',
  'gov.editRule': '编辑阈值',
  'gov.editConditions': '阈值 DSL（JSON）',
  'gov.paramStatus': '参数状态',
  'gov.riskLevel': '风险等级',
  'gov.compareReplay': '试回放对比',
  'gov.saveRule': '保存',
  'gov.cancelEdit': '取消',
  'gov.beforeEdit': '改前',
  'gov.afterEdit': '改后',
  'gov.conditionsInvalid': '阈值 DSL 需为 JSON 对象',
  'gov.saveFailed': '保存失败',
  'gov.paramDemoOption': '模拟演示阈值',
  'gov.paramVerifiedOption': '已核验阈值',
  'gov.ruleFilterHazardAll': '全部灾种',
  'gov.ruleFilterStatusAll': '全部状态',
  'gov.ruleFilterEnabled': '已启用',
  'gov.ruleFilterDisabled': '已停用',
  'gov.ruleEmpty': '当前筛选条件下暂无规则',
  'gov.hazardHeatStress': '高温热害',
  'gov.hazardContinuousRain': '连阴雨',
  'gov.hazardHighWind': '大风',
  'gov.hazardHeavyRain': '暴雨',
  'gov.hazardDrought': '干旱',
  'gov.hazardEarlyFrost': '早霜',
  'gov.ruleAdd': '新增规则',
  'gov.ruleCreateTitle': '新增灾害规则',
  'gov.ruleCreated': '已新增规则 {id}',
  'gov.ruleSaved': '已保存规则 {id}',
  'gov.ruleNameRequired': '请填写规则名称',
  'gov.ruleNameLabel': '规则名称',
  'gov.ruleIdOptional': '规则 ID（可选）',
  'gov.ruleHazardLabel': '灾种',
  'gov.rulePriority': '优先级 {priority}',
  'gov.rulePriorityLabel': '优先级',
  'gov.ruleRecommendations': '建议动作：{codes}',
  'gov.ruleRecommendationsLabel': '建议动作编码（逗号分隔）',
  'gov.ruleReviewStatus': '审核：{status}',
  'gov.ruleThresholdSource': '依据：{source}',
  'gov.dslModeType': '条件类型',
  'gov.dslTypeConsecutiveHours': '连续小时达标',
  'gov.dslTypeWindowMax': '时间窗最大值',
  'gov.dslTypeWindowMin': '时间窗最小值',
  'gov.dslTypeWindowSum': '时间窗累计值',
  'gov.dslTypeWindowMean': '时间窗均值',
  'gov.dslTypeConsecutiveDays': '连续天数达标',
  'gov.dslFieldLabel': '监测字段',
  'gov.dslOperatorLabel': '比较符号',
  'gov.dslValueLabel': '阈值数值',
  'gov.dslMinHoursLabel': '最短持续小时',
  'gov.dslMaxGapHoursLabel': '允许中断小时',
  'gov.dslWindowHoursLabel': '时间窗小时数（可选）',
  'gov.dslAggLabel': '日内聚合方式',
  'gov.dslAggSum': '累计',
  'gov.dslAggMax': '最大值',
  'gov.dslAggMin': '最小值',
  'gov.dslAggMean': '均值',
  'gov.dslMinDaysLabel': '最短持续天数',
  'gov.dslMinHoursPerDayLabel': '每日最少样本小时',
  'gov.dslCompositeHint': '当前为组合或多子句规则，请在下方直接编辑 JSON',
  'gov.dslTypeSameHourAll': '同一小时全部满足',
  'gov.dslTypeAllOf': '同时满足',
  'gov.dslTypeAnyOf': '满足任一',
  'gov.dslAddCondition': '添加条件',
  'gov.dslRemoveCondition': '移除条件',
  'gov.dslAdvancedJson': '高级：原始条件 JSON',
  'workbench.meanHumidity': '平均相对湿度',
  'gov.dslMinCoverageHoursLabel': '每日最少覆盖小时（可选）',
  'workbench.missingElements': '缺测要素',
  'workbench.peakWind': '最大风速',
  'workbench.peakRain': '最大小时降水',
  'workbench.totalRain': '累计降水',
  'workbench.meanMoisture': '平均土壤墒情',
  'workbench.lowTemperature': '最低气温',
  'workbench.highTemperature': '最高气温',
  'workbench.stageMissing': '暂无生育期记录',
  'workbench.riskPendingData': '关键数据待补齐',
  'workbench.noRiskTriggered': '未触发风险规则',
  'workbench.actionHeat': '核对田间降温与灌溉措施，再形成建议',
  'workbench.actionRain': '核对排水与防渍措施，再形成建议',
  'workbench.actionWind': '核对防倒伏措施，再形成建议',
  'workbench.actionDrought': '核对土壤墒情与灌溉安排，再形成建议',
  'workbench.actionFrost': '核对防霜措施，再形成建议',
  'workbench.actionReview': '核对田间情况并形成建议',
  'workbench.riskConflict': '多条风险规则同时触发，请综合复核',
  'workbench.riskBasis': '研判依据与溯源',
  'workbench.assessmentId': '研判编号',
  'workbench.sixRiskHandoffPrompt': '请基于地块 {plot} 已保存的六类灾害研判 {assessment} 生成农业气象服务专报初稿（forecast_run_id={run}，growth_record_id={stage}，hours={hours}，trace_id={trace}），保留风险结论、数据来源与人工审核标识。',
  'archive.pageTitle': '制种档案',
  'archive.pageSubtitle': '按地块核对生育期与代表站',
  'archive.navTitle': '制种档案',
  'archive.onlyPending': '仅看待确认地块',
  'archive.stationPending': '代表站待确认',
  'archive.stationMissing': '尚未配置代表站',
  'archive.stageMissing': '缺少当前生育期记录',
  'archive.viewRisk': '查看风险研判',
  'archive.searchStation': '按站名或站号搜索',
  'archive.stationUnselected': '请选择代表站',
  'archive.unknownStation': '历史代表站（{id}）',
  'gov.replaySourceSummary': '{station} · {start}–{end} · 共 {total} 条，有效 {valid} 条，缺测 {missing} 条',
  'gov.sequenceLoading': '正在加载观测数据…',
  'gov.sequenceTime': '时间',
  'gov.sequenceQuality': '质量标记',
  'gov.opAtLeast': '达到或超过',
  'gov.opAbove': '高于',
  'gov.opAtMost': '不高于',
  'gov.opBelow': '低于',
  'sourcePanel.title': '知识原文',
  'sourcePanel.empty': '点击对话中的知识引用编号，可在此查看对应原文。',
  'sourcePanel.openCitationTitle': '点击在侧边栏查看知识库原文（{id}）',
  'sourcePanel.sourceOrg': '来源机构',
  'sourcePanel.sectionPath': '所属章节',
  'sourcePanel.chunkId': '切块编号',
  'sourcePanel.authoritative': '权威资料',
  'sourcePanel.unverified': '演示资料',
  'sourcePanel.recent': '最近查看',
  'gov.opEqual': '等于',
  'gov.joinAll': '，且',
  'gov.joinAny': '，或',
  'gov.summaryHours': '，连续至少 {hours} 小时',
  'gov.summaryDays': '，连续至少 {days} 天',
  'gov.summaryWindow': '{hours} 小时内',
  'gov.fieldTemperatureC': '气温 (°C)',
  'gov.fieldTemperatureMaxC': '日最高温 (°C)',
  'gov.fieldTemperatureMinC': '日最低温 (°C)',
  'gov.fieldRelativeHumidityPct': '相对湿度 (%)',
  'gov.fieldWindSpeedMs': '风速 (m/s)',
  'gov.fieldPrecipitationMm': '降水量 (mm)',
  'gov.fieldSoilMoisturePct': '土壤墒情 (%)',
  'gov.fieldSunshineHours': '日照时数 (h)',
  'gov.customRangeInvalid': '请选择有效的起止时间，且结束时间晚于开始时间',
  'gov.addPlot': '新增地块',
  'gov.editPlot': '编辑',
  'gov.manageStages': '生育期排期',
  'gov.queryDateLabel': '查询日期',
  'gov.searchPlotsPlaceholder': '搜索地块、乡镇、品种、企业或站点',
  'gov.archiveLoading': '正在加载制种档案…',
  'gov.archiveEmpty': '暂无符合条件的制种地块档案',
  'gov.colArea': '面积(亩)',
  'gov.colStation': '代表站',
  'gov.colHarvest': '预计收获',
  'gov.colActions': '操作',
  'gov.stageCountBadge': '{count} 个阶段',
  'gov.plotSaved': '地块档案已保存',
  'gov.plotModalCreateTitle': '新增制种地块',
  'gov.plotModalEditTitle': '编辑制种地块',
  'gov.plotIdLabel': '地块编号',
  'gov.plotNameLabel': '地块名称',
  'gov.townLabel': '乡镇',
  'gov.villageLabel': '村组',
  'gov.areaMuLabel': '面积（亩）',
  'gov.varietyLabel': '制种品种',
  'gov.enterpriseLabel': '制种企业',
  'gov.sowingDateLabel': '播期',
  'gov.harvestDateLabel': '预计收获期',
  'gov.primaryStationLabel': '代表气象站编号',
  'gov.sowingRatioLabel': '父母本行比',
  'gov.femaleParentLabel': '母本',
  'gov.maleParentLabel': '父本',
  'gov.plotIdRequired': '请填写地块编号和地块名称',
  'gov.plotAreaInvalid': '面积须为非负数字',
  'gov.plotHarvestBeforeSowing': '预计收获期不能早于播期',
  'gov.stagesPanelTitle': '生育期排期 — {plot}',
  'gov.addStage': '新增生育期',
  'gov.editStage': '编辑',
  'gov.stagesLoading': '正在加载生育期排期…',
  'gov.stagesEmpty': '该地块暂未录入生育期排期',
  'gov.stageCodeLabel': '生育期代码',
  'gov.stageNameLabel': '生育期名称',
  'gov.stageStartLabel': '开始日期',
  'gov.stageEndLabel': '结束日期',
  'gov.stageSourceLabel': '数据来源',
  'gov.stageReasonLabel': '修订原因',
  'gov.stageSaved': '生育期排期已保存',
  'gov.stageRequiredError': '请完整填写生育期代码、名称和起止日期',
  'gov.stageDateOrderError': '结束日期不能早于开始日期',
  'gov.stageCustomCode': '自定义阶段',
  'gov.stageEmergence': '出苗期',
  'gov.stageSeedling': '苗期',
  'gov.stageJointing': '拔节期',
  'gov.stageTasseling': '抽雄吐丝期',
  'gov.stagePollination': '散粉授粉期',
  'gov.stageFilling': '灌浆期',
  'gov.stageMaturity': '成熟期',
  'gov.sourceManualConfirmed': '人工核定',
  'gov.sourceFieldSurvey': '田间调查',
  'gov.sourceEstimated': '播期推算',
  'gov.revisionsTitle': '生育期修订留痕',
  'gov.revisionsEmpty': '暂无生育期修订记录',
  'gov.revActionCreate': '新增',
  'gov.revActionUpdate': '修订',
  'gov.landIdle': '非种植季',
  'gov.landPlanted': '在田',
  'gov.tplAdd': '新建模板',
  'gov.tplEdit': '编辑模板',
  'gov.tplLoading': '正在加载服务模板…',
  'gov.tplEmpty': '暂无服务产品模板',
  'gov.tplSelectHint': '请在左侧选择一个服务模板查看或编辑配置',
  'gov.tplReportType': '产品类型',
  'gov.tplStatus': '启用状态',
  'gov.tplStatusEffective': '生效中',
  'gov.tplStatusDraft': '草稿',
  'gov.tplStatusDisabled': '已停用',
  'gov.tplVariablesTitle': '变量字典',
  'gov.tplVarKey': '变量键',
  'gov.tplVarLabel': '中文名称',
  'gov.tplVarDefault': '默认值',
  'gov.tplVarRequired': '必填',
  'gov.tplVarOptional': '可选',
  'gov.tplAddVar': '添加变量',
  'gov.tplRemove': '删除',
  'gov.tplSectionsTitle': '模板章节正文',
  'gov.tplSectionCode': '章节编码',
  'gov.tplSectionTitle': '章节标题',
  'gov.tplSectionBody': '章节模板正文',
  'gov.tplAddSection': '添加章节',
  'gov.tplMoveUp': '上移',
  'gov.tplMoveDown': '下移',
  'gov.tplPreviewTitle': '变量试填与预览',
  'gov.tplPreviewMissing': '缺少必填变量，生成将被阻断：{fields}',
  'gov.tplPreviewPlaceholder': '输入 {field} 示例内容',
  'gov.tplCreateTitle': '新建服务产品模板',
  'gov.tplIdLabel': '模板编号（可选，留空自动生成）',
  'gov.tplVersionLabel': '版本号',
  'gov.tplNameLabel': '模板名称',
  'gov.tplSaved': '服务产品模板已保存',
  'gov.tplValidationName': '请填写模板名称和产品类型',
  'gov.tplValidationSections': '请至少保留一个包含编码、标题和正文的章节',
  'gov.tplValidationVars': '变量键不能为空且不能重复',
  'gov.tplSectionSummary': '{sections} 个章节 · {required} 个必填变量',
  'unit.windSpeed': 'm/s',
  'unit.precipitation': 'mm',
  'layer.button': '图层',
  'plot.stationShort': '站点',
  'plot.forecastShort': '预报',
  'plot.riskShort': '风险',
  'map.zoomIn': '放大',
  'map.zoomOut': '缩小',
  'map.resetView': '复位全览',
  'grid.loadFailed': '预报网格加载失败',
  'grid.windLoadFailed': '风流场加载失败',
  'risk.loadFailed': '地块灾害风险研判失败',
  'panel.obsLoadFailed': '站点实况序列加载失败',
  'panel.obsBadge': '历史实况',
  'panel.fcstBadge': '未来预报',
  'layer.sectionBaseMap': '底图样式',
  'layer.sectionMetrics': '显示指标',
  'layer.sectionOverlays': '地图图层',
  'layer.sectionGridExtras': '预报网格要素',
  'layer.sectionClipRegion': '显示范围',
  'workbench.pullUpDetails': '上拉查看折线图与研判',
  'workbench.collapseDetails': '收起面板',
  'workbench.expandSheet': '展开高度',
  'workbench.restoreSheet': '恢复默认高度',
  'workbench.clearSearch': '清除搜索',
  'legend.stations': '站点',
  'legend.plots': '地块',
  'panel.collapse': '收起图表',
  'panel.expandChart': '放大图表',
  'panel.riskPeak24h': '24h峰值',
  'module.placeholderBadge': '待建设',
  'module.placeholderScopeLabel': '规划内容：',
  'module.placeholderHint': '当前已预留模块外壳，可继续在右侧对话框中开展查询与协作',
  'module.growthMonitor.navTitle': '生育期监测',
  'module.growthMonitor.pageTitle': '生育期监测',
  'module.growthMonitor.pageSubtitle': '地块生育期、发育进度、关键期提醒、花期相遇诊断。',
  'module.growthMonitor.scope': '地块生育期、发育进度、关键期提醒、花期相遇诊断',
  'module.disasterAssess.navTitle': '灾害监测评估',
  'module.disasterAssess.pageTitle': '灾害监测评估',
  'module.disasterAssess.pageSubtitle': '风险分布、阈值触发、灾害事件、灾后影响评估。',
  'module.disasterAssess.scope': '风险分布、阈值触发、灾害事件、灾后影响评估',
  'module.farmingGuide.navTitle': '农事作业指导',
  'module.farmingGuide.pageTitle': '农事作业指导',
  'module.farmingGuide.pageSubtitle': '播种、防冻、灌溉、去雄授粉、抢收晾晒的措施与窗口。',
  'module.farmingGuide.scope': '播种、防冻、灌溉、去雄授粉、抢收晾晒的措施与窗口',
  'products.tabReview': '审签发布',
  'products.tabStageAnalysis': '阶段分析与生产总结',
  'products.tabMaterialGen': '材料生成',
  'products.tabHistoryArchive': '历史档案',
  'products.tabServiceStats': '服务统计',
  'products.stageAnalysis.subtitle': '按生育阶段开展气象条件复盘与生产总结分析。',
  'products.stageAnalysis.scope': '阶段气象复盘、长势与产量影响分析、生产总结报告',
  'products.materialGen.subtitle': '基于模板与实况预报数据一键组装专题服务材料。',
  'products.materialGen.scope': '专题材料起草、专题图装配、知识依据自动引用',
  'products.historyArchive.subtitle': '检索历次已签发的服务产品、历史版本与导出记录。',
  'products.historyArchive.scope': '历史专报查询、签发版本追溯、归档导出管理',
  'products.serviceStats.subtitle': '统计各周期服务产品发布频次、覆盖对象与时效表现。',
  'products.serviceStats.scope': '发布量统计、渠道触达率、审签时效与服务覆盖分析',
  'config.navTitle': '业务配置',
  'config.pageTitle': '业务配置',
  'config.pageSubtitle': '地块档案、周年方案、规则阈值、服务对象、模板和渠道配置。',
  'config.tabArchive': '地块档案',
  'config.tabKnowledge': '知识库',
  'config.tabRules': '规则阈值',
  'config.tabTemplates': '模板配置',
  'config.tabAnnualPlan': '周年方案',
  'config.tabServiceTargets': '服务对象',
  'config.tabChannels': '渠道配置',
  'config.annualPlan.subtitle': '维护制种玉米全生育期周年气象服务方案与关键节点计划。',
  'config.annualPlan.scope': '周年服务日历、分阶段服务任务、关键生育期提醒计划',
  'config.serviceTargets.subtitle': '维护制种企业、合作社、基地负责人及订阅接收名单。',
  'config.serviceTargets.scope': '服务对象名录、地块归属关系、订阅主题与接收人配置',
  'config.channels.subtitle': '配置服务产品发布渠道、推送模板与回执策略。',
  'config.channels.scope': '门户发布、短信推送、微信/政务渠道及分发参数配置',
  'collab.audienceGroupLabel': '目标服务对象',
  'collab.audienceMeteorology': '气象业务',
  'collab.audienceAgriculture': '农业部门',
  'collab.audienceGrower': '种植户/企业',
  'collab.pinnedContextLabel': '已锁定：{label}',
  'collab.candidateContextLabel': '当前浏览：{label}',
  'collab.globalContextLabel': '全局问答（未锁定页面对象）',
  'collab.attachCandidate': '关联本轮',
  'collab.dismissCandidate': '关闭当前页提示',
  'collab.unbindContext': '解除上下文锁定',
  'collab.switchToCurrentPage': '切换为当前页：{label}',
  'collab.quickProductCheck': '核对草稿与事实依据',
  'collab.quickProductCheckPrompt': '请核对当前产品章节与已保存的评估事实、规则阈值和审核声明是否一致，并指出缺漏。',
  'collab.quickProductGrower': '改写为种植户口吻',
  'collab.quickProductGrowerPrompt': '请将当前章节改写为种植户/企业可执行口吻（结论+动作+时间窗口），并通过 propose_product_section_patch 提交修改建议。',
  'collab.quickProductDeriveAgri': '同源派生农业决策版',
  'collab.quickProductDeriveAgriPrompt': '请基于当前源产品同源派生农业部门决策版草稿（调用 generate_service_product_draft 并保留同源事实与附图）。',
  'collab.quickWeatherExplain': '解读当前视图',
  'collab.quickWeatherExplainPrompt': '请结合当前选中对象的实况/预报数据与生育期特征，解读关键气象信号及农事影响。',
  'collab.quickWeatherDraft': '基于当前视图起草专报',
  'collab.quickWeatherDraftPrompt': '请基于当前选中对象及其最新确定性风险研判起草农业气象服务专报初稿。',
  'proposal.cardTitle': 'AI 章节修改建议',
  'proposal.metaSummary': '{id} · lock {lock} · {status}',
  'proposal.statusPending': '待处理',
  'proposal.statusStaged': '已采纳（未保存）',
  'proposal.statusSaved': '已保存 · v{version}',
  'proposal.statusRejected': '已拒绝',
  'proposal.statusStale': '已过期',
  'proposal.openInReview': '在审签台对比查看',
  'proposal.reject': '拒绝建议',
  'proposal.stageToEditor': '采纳到编辑器（未保存）',
  'proposal.overwriteLocalAndStage': '放弃本地修改并采纳',
  'proposal.forceAdoptWithoutBaseline': '已核对，强制覆盖到编辑器',
  'proposal.copySuggestion': '复制建议正文',
  'proposal.copied': '已复制',
  'proposal.currentEditorLabel': '当前编辑器正文',
  'proposal.aiSuggestedLabel': 'AI 建议正文',
  'proposal.localConflictWarn': '在等待建议期间本地正文已发生未保存修改（冲突保护），请先对比核对，禁止静默覆盖。',
  'proposal.missingBaselineWarn': '该建议缺少可信的正文基线摘要，已禁止普通一键采纳；请先对比核对，确认无误后再手动覆盖或复制。',
  'proposal.staleWarn': '服务端版本或审签状态已变更，当前建议已过期，禁止一键采纳。',
  'proposal.stagedNotice': '已采纳到本地编辑器（尚未保存），请核对后点击「保存草稿」正式提交。',
  'proposal.savedNotice': '已随产品版本 v{version}（lock {lock}）保存生效。',
  'products.aiPolish': 'AI 润色',
  'products.aiFactCheck': 'AI 核对依据',
  'products.aiGrowerTone': '转种植户口吻',
  'products.aiPolishPrompt': '请润色当前章节表达使其更精炼规范（不得改动气象数值与事实依据），并通过 propose_product_section_patch 提交修改建议。',
  'products.aiFactCheckPrompt': '请逐项核对当前章节正文与已保存的评估事实、规则阈值和知识引用是否一致。',
  'products.aiGrowerTonePrompt': '请将当前章节改写为种植户可执行短讯口吻（结论+措施+具体时间窗口），并通过 propose_product_section_patch 提交修改建议。',
  'products.deriveAgriculture': '同源派生农业版',
  'products.deriveGrower': '同源派生种植户版',
  'products.derivePrompt': '请基于源产品 {sourceId} 同源派生「{audience}」版本草稿：调用 generate_service_product_draft，显式传入 source_product_id="{sourceId}" 与 audience="{audienceCode}"，按目标对象口吻重写模板变量，严禁篡改原产品的评估事实、专题图与知识引用。',
  'products.derivedFrom': '同源派生自 {id}',
  'products.localDraftRecovered': '已自动恢复上次未保存的本地编辑草稿（含 {count} 条已采纳待保存的 AI 建议），可继续编辑、放弃恢复或立即保存草稿。',
  'products.localDraftStale': '检测到基于旧版本（lock {lock}）的本地未保存草稿，当前保留服务端最新正文，核对后可清除旧草稿。',
  'products.discardLocalDraft': '放弃本地草稿',
  'products.remoteUpdatedBanner': '检测到服务端已更新至新版本（lock {lock}），当前保留你的未保存编辑。',
  'products.reloadServerVersion': '加载服务端最新版',
  'products.unsavedBadge': '本地未保存',
}
